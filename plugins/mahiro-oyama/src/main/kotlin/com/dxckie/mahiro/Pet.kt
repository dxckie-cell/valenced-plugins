package com.dxckie.mahiro

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.os.SystemClock
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random

/** Draws the current sprite; the art faces left, so it is mirrored when the pet faces right. */
internal class PetView(context: Context, private val owner: Pet) : View(context) {
	var frame: Bitmap? = null
	var flip = false
	private val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
	private val dest = RectF()

	init {
		// Moving the pet then only moves a GPU texture; it is redrawn only when the sprite changes.
		setLayerType(LAYER_TYPE_HARDWARE, null)
	}

	override fun onDraw(canvas: Canvas) {
		val bmp = frame ?: return
		dest.set(0f, 0f, width.toFloat(), height.toFloat())
		if (flip) {
			canvas.save()
			canvas.scale(-1f, 1f, width / 2f, 0f)
			canvas.drawBitmap(bmp, null, dest, paint)
			canvas.restore()
		} else {
			canvas.drawBitmap(bmp, null, dest, paint)
		}
	}

	/** Only the drawn character takes touches; the transparent corners of the sprite let them through. */
	private fun hits(x: Float, y: Float): Boolean {
		val bmp = frame ?: return false
		val cx = if (flip) width - x else x
		val px = (cx * bmp.width / width).toInt().coerceIn(0, bmp.width - 1)
		val py = (y * bmp.height / height).toInt().coerceIn(0, bmp.height - 1)
		return (bmp.getPixel(px, py) ushr 24) > 40
	}

	override fun onTouchEvent(event: MotionEvent): Boolean {
		if (event.actionMasked == MotionEvent.ACTION_DOWN) {
			if (!hits(event.x, event.y)) return false
			// Discord's own gesture handlers must not take the drag over: a cancelled drag drops her instead of throwing her.
			parent?.requestDisallowInterceptTouchEvent(true)
		}
		return runCatching { owner.onTouch(event) }.getOrDefault(false)
	}
}

/**
 * One Mahiro: runs the Shimeji animation graph (animation.json) on its own [PetView]. Everything here
 * runs on the main thread, driven by [Pets]. One tick is 40 ms (25 per second), the unit of
 * `durationTicks` and of a frame's `dx` / `dy`; the drawn position is interpolated between ticks
 * so movement is smooth at any refresh rate.
 */
internal class Pet {
	private var prevX = 0f
	private var prevY = 0f

	private var move: Move? = null
	private var frameIdx = 0
	private var frameTick = 0
	private var moveTicks = 0
	private var airTicks = 0
	private var tickLimit = Int.MAX_VALUE
	/** -1 faces left (the art's own direction), 1 faces right. */
	private var facing = -1

	private var view: PetView? = null
	private var x = 0f
	private var y = 0f
	private var posReady = false

	private val script get() = Pets.script
	private val size get() = Pets.size
	private val unit get() = Pets.unit

	/** minX, maxX, minY, maxY of the view's top-left corner, so the body (not the padding) meets the edges. */
	private val bounds = FloatArray(4)

	private var pressing = false
	private var dragging = false
	private var flinging = false
	private var downX = 0f
	private var downY = 0f
	private var downAt = 0L
	private var offX = 0f
	private var offY = 0f
	private var fvx = 0f
	private var fvy = 0f
	private val history = ArrayDeque<FloatArray>()

	// ---------------------------------------------------------------- lifecycle

	fun attach(root: ViewGroup) {
		detach()
		val pet = PetView(root.context, this)
		root.addView(pet, FrameLayout.LayoutParams(size.toInt(), size.toInt()))
		view = pet
		posReady = false
		dragging = false
		flinging = false
		pressing = false
	}

	fun detach() {
		(view?.parent as? ViewGroup)?.removeView(view)
		view = null
	}

	/** Brings the pet near the middle of the screen; it drops from there. */
	fun recenter() {
		val b = bounds(true)
		spawn((b[0] + b[1]) / 2f + (Random.nextFloat() - 0.5f) * size * 2f, (b[2] + b[3]) / 2f)
	}

	/** Size or speed changed; [old] is the previous size. */
	fun resized(old: Float) {
		val v = view ?: return
		x += (old - size) / 2f
		y += old - size
		prevX = x
		prevY = y
		v.layoutParams = v.layoutParams.apply { width = size.toInt(); height = size.toInt() }
	}

	/** The edges the pet can reach: under the status bar, above the nav bar or keyboard. */
	private fun bounds(force: Boolean = false): FloatArray {
		if (Pets.decor == null) return bounds
		Pets.refreshArea(force)
		// The body (not the transparent sprite margin) meets the edge, measured on the frame being drawn.
		val box = Sprites.box(move?.frames?.getOrNull(frameIdx)?.sprite ?: 0)
		val left = if (facing > 0) 1f - box[2] else box[0]
		val right = if (facing > 0) 1f - box[0] else box[2]
		bounds[0] = -size * left
		bounds[1] = (Pets.areaR - size * right).coerceAtLeast(bounds[0])
		bounds[2] = Pets.areaT - size * box[1]
		bounds[3] = (Pets.areaB - size * box[3]).coerceAtLeast(bounds[2])
		return bounds
	}

	/** The phone is being shaken: she is thrown off in a random direction, unless a finger holds her. */
	fun shake() {
		if (pressing || !posReady) return
		val angle = Random.nextFloat() * 2f * PI.toFloat()
		val speed = dp(1500f) + Random.nextFloat() * dp(1500f)
		fvx = cos(angle) * speed
		fvy = sin(angle) * speed
		if (fireEvent("FLING_START", emptySet())) flinging = true
	}

	// ---------------------------------------------------------------- loop

	fun tick() {
		prevX = x
		prevY = y
		step()
	}

	private fun step() {
		val s = script ?: return
		val b = bounds()
		if (!posReady) spawn(b[0] + Random.nextFloat() * (b[1] - b[0]), b[2])
		var m = move ?: return
		// The keyboard went away under a pet standing on it: it falls, like Shimeji off a closed window.
		// Sprites differ a little in where the body ends, so keep it flush with the edge it rides.
		if (!dragging && !flinging) {
			when (m.type) {
				"GROUND" -> if (y < b[3] - maxOf(dp(3f), size * 0.03f)) {
					enter(s.moves[s.default] ?: return)
					m = move ?: return
				} else {
					y = b[3]
				}
				"WALL" -> x = if (facing < 0) b[0] else b[1]
				"CEILING" -> y = b[2]
			}
		}
		if (flinging) stepFling(b) else if (!dragging) stepMove(m, b)

		val cur = move ?: return
		moveTicks++
		airTicks++
		var finished = false
		if (++frameTick >= cur.frames[frameIdx].ticks) {
			frameTick = 0
			frameIdx++
			if (frameIdx >= cur.frames.size) {
				if (cur.loop) {
					frameIdx = 0
				} else {
					frameIdx = cur.frames.size - 1
					finished = true
				}
			}
		}
		if (!dragging && !flinging && (finished || moveTicks >= tickLimit)) go(cur.onFinish)
	}

	private fun stepMove(m: Move, b: FloatArray) {
		val f = m.frames[frameIdx]
		var dy = f.dy * unit
		// Falling speeds up to three times its listed rate.
		if (m.type == "AIR" && m.subtype == "FALLING") dy *= (1f + airTicks / 20f).coerceAtMost(3f)
		x = (x + f.dx * unit).coerceIn(b[0], b[1])
		y = (y + dy).coerceIn(b[2], b[3])
		val touched = touches(b, 1f)
		if (touched.isEmpty()) return
		val t = pickBorder(m, touched) ?: return
		go(t.choices)
	}

	private fun stepFling(b: FloatArray) {
		val dt = Pets.TICK_MS / 1000f
		// Going up she flies straight to the ceiling; gravity only pulls once she moves down.
		if (fvy > 0f) fvy += dp(800f) * dt
		val nx = x + fvx * dt
		val ny = y + fvy * dt
		val touched = HashSet<Border>()
		if (nx <= b[0]) touched.add(Border.LEFT)
		if (nx >= b[1]) touched.add(Border.RIGHT)
		if (ny <= b[2]) touched.add(Border.TOP)
		if (ny >= b[3]) touched.add(Border.BOTTOM)
		x = nx.coerceIn(b[0], b[1])
		y = ny.coerceIn(b[2], b[3])
		if (touched.isEmpty()) return
		flinging = false
		if (!fireEvent("FLING_END", touched)) fall()
	}

	private fun touches(b: FloatArray, tolerance: Float): Set<Border> {
		val out = HashSet<Border>()
		if (x <= b[0] + tolerance) out.add(Border.LEFT)
		if (x >= b[1] - tolerance) out.add(Border.RIGHT)
		if (y <= b[2] + tolerance) out.add(Border.TOP)
		if (y >= b[3] - tolerance) out.add(Border.BOTTOM)
		return out
	}

	// ---------------------------------------------------------------- graph

	private fun facingName() = if (facing < 0) "LEFT" else "RIGHT"

	private fun spawn(atX: Float, atY: Float) {
		val s = script ?: return
		x = atX
		y = atY
		prevX = atX
		prevY = atY
		posReady = true
		dragging = false
		flinging = false
		val key = s.initial.randomOrNull() ?: s.default
		enter(s.moves[key] ?: s.moves.values.firstOrNull() ?: return)
	}

	private fun fall() {
		val s = script ?: return
		enter(s.moves[s.default] ?: return)
	}

	/** Starts [m]; ground, wall and ceiling moves are put against the edge they belong to. */
	private fun enter(m: Move) {
		move = m
		frameIdx = 0
		frameTick = 0
		moveTicks = 0
		airTicks = 0
		tickLimit = if (m.hasAuto && m.loop && m.maxTicks > 0) Random.nextInt(m.minTicks, maxOf(m.minTicks, m.maxTicks) + 1) else Int.MAX_VALUE
		val b = bounds()
		when (m.type) {
			"GROUND" -> y = b[3]
			"WALL" -> x = if (facing < 0) b[0] else b[1]
			"CEILING" -> y = b[2]
		}
	}

	private fun applyFacing(name: String?) {
		when (name) {
			"LEFT" -> facing = -1
			"RIGHT" -> facing = 1
			"RANDOM" -> facing = if (Random.nextBoolean()) 1 else -1
			"EVENT_VELOCITY" -> if (fvx != 0f) facing = if (fvx < 0) -1 else 1
		}
	}

	/** Picks one of [choices] by weight and moves to it; false when there is nothing to go to. */
	private fun go(choices: List<Choice>): Boolean {
		val s = script ?: return false
		val total = choices.sumOf { it.weight.toDouble() }
		if (choices.isEmpty() || total <= 0.0) return false
		var roll = Random.nextDouble() * total
		var chosen = choices.last()
		for (c in choices) {
			roll -= c.weight
			if (roll < 0) { chosen = c; break }
		}
		val next = s.moves[chosen.to] ?: return false
		applyFacing(chosen.facing)
		enter(next)
		return true
	}

	/** The most specific border rule (a matching facing ranks higher), else none. */
	private fun pickBorder(m: Move, touched: Set<Border>): Transition? {
		var best: Transition? = null
		var bestScore = -1
		for (t in m.borders) {
			val edge = t.whenBorder ?: continue
			if (edge !in touched) continue
			if (t.facing != null && t.facing != facingName()) continue
			val score = if (t.facing != null) 2 else 1
			if (score > bestScore) { best = t; bestScore = score }
		}
		return best
	}

	/** Runs the best matching event rule: this move's own, else the global ones. */
	private fun fireEvent(name: String, touched: Set<Border>): Boolean {
		val s = script ?: return false
		val m = move ?: return false
		var best: Transition? = null
		var bestScore = -1
		for (t in m.events + s.events) {
			if (t.event != name) continue
			var score = 0
			if (t.from != null && t.from != "*") {
				if (t.from != m.key) continue
				score += 2
			}
			if (t.whenBorder != null) {
				if (t.whenBorder !in touched) continue
				score++
			}
			if (t.facing != null) {
				if (t.facing != facingName()) continue
				score++
			}
			if (t.allowedTypes != null) {
				if (m.type !in t.allowedTypes) continue
				score++
			}
			if (score > bestScore) { best = t; bestScore = score }
		}
		return best != null && go(best.choices)
	}

	// ---------------------------------------------------------------- touch

	fun onTouch(event: MotionEvent): Boolean {
		val now = SystemClock.uptimeMillis()
		val rx = event.rawX
		val ry = event.rawY
		when (event.actionMasked) {
			MotionEvent.ACTION_DOWN -> {
				pressing = true
				downX = rx; downY = ry; downAt = now
				offX = rx - x; offY = ry - y
				history.clear()
				history.addLast(floatArrayOf(0f, rx, ry))
			}
			MotionEvent.ACTION_MOVE -> {
				// Times count from the touch down: uptime in a Float is only good to 16 ms or worse after a day or two
				// on, which made flick speeds jump about. Samples Android batched into this event count too.
				val dx = rx - event.x
				val dy = ry - event.y
				for (i in 0 until event.historySize)
					history.addLast(floatArrayOf((event.getHistoricalEventTime(i) - event.downTime).toFloat(), event.getHistoricalX(i) + dx, event.getHistoricalY(i) + dy))
				val at = (event.eventTime - event.downTime).toFloat()
				history.addLast(floatArrayOf(at, rx, ry))
				while (history.size > 2 && at - history.first()[0] > 120f) history.removeFirst()
				if (pressing && !dragging && !flinging && hypot(rx - downX, ry - downY) > dp(8f)) {
					dragging = true
					haptic()
					fireEvent("DRAG_START", emptySet())
				}
				if (dragging) {
					val b = bounds()
					x = (rx - offX).coerceIn(b[0], b[1])
					y = (ry - offY).coerceIn(b[2], b[3])
				}
			}
			MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> release(event.actionMasked == MotionEvent.ACTION_CANCEL, now, (event.eventTime - event.downTime).toFloat())
		}
		return true
	}

	private fun release(cancelled: Boolean, now: Long, upAt: Float) {
		pressing = false
		if (dragging) {
			dragging = false
			val cap = dp(4000f)
			// The fastest stretch of the last moments, not first to last: a finger slows down as it lifts, and that
			// made a real flick look like a gentle drag.
			var vx = 0f
			var vy = 0f
			var best = 0f
			val pts = history.toList()
			for (i in 1 until pts.size) {
				val seconds = (pts[i][0] - pts[i - 1][0]) / 1000f
				if (seconds < 0.004f) continue
				val sx = (pts[i][1] - pts[i - 1][1]) / seconds
				val sy = (pts[i][2] - pts[i - 1][2]) / seconds
				val sp = hypot(sx, sy)
				if (sp > best) { best = sp; vx = sx.coerceIn(-cap, cap); vy = sy.coerceIn(-cap, cap) }
			}
			// A cancelled drag still throws her with the speed it had, so a parent taking the gesture over cannot drop her.
			// A finger that rested for a moment before lifting is a drop, not a throw.
			val rested = pts.isNotEmpty() && upAt - pts.last()[0] > 100f
			if (hypot(vx, vy) > dp(350f) && !rested) {
				// A throw carries further than the finger moved, so a flick can reach the ceiling.
				fvx = (vx * 1.6f).coerceIn(-cap, cap)
				fvy = (vy * 1.6f).coerceIn(-cap, cap)
				// Even a gentle flick flies at least this fast, so it reaches the edge it points at.
				val speed = hypot(fvx, fvy)
				val floor = dp(1200f)
				if (speed < floor) {
					fvx *= floor / speed
					fvy *= floor / speed
				}
				flinging = fireEvent("FLING_START", emptySet())
				if (!flinging) fall()
			} else if (!fireEvent("DRAG_END", touches(bounds(true), dp(16f)))) {
				fall()
			}
		} else if (!cancelled && now - downAt < 400) {
			haptic()
			fireEvent("TAP", emptySet())
		}
	}

	private fun haptic() {
		if (Settings.haptics) view?.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
	}

	// ---------------------------------------------------------------- draw

	fun render() {
		val v = view ?: return
		val m = move ?: return
		val bmp = Sprites.get(m.frames[frameIdx].sprite)
		val flip = facing > 0
		if (v.frame !== bmp || v.flip != flip) {
			v.frame = bmp
			v.flip = flip
			v.invalidate()
		}
		// Between ticks the pet is drawn part of the way from its last position to its new one;
		// while dragged it sticks to the finger.
		val t = if (dragging) 1f else (Pets.acc / Pets.TICK_MS).coerceIn(0f, 1f)
		v.translationX = prevX + (x - prevX) * t
		v.translationY = prevY + (y - prevY) * t
	}
}
