package com.dxckie.mahiro

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.SystemClock
import android.view.Choreographer
import android.view.ViewGroup
import android.view.WindowInsets
import kotlin.math.abs
import kotlin.math.sqrt

/** All the Mahiros on screen, the shared vsync loop, and what they share: the window, size and edges. */
internal object Pets {
	const val TICK_MS = 40L
	/** m/s² beyond gravity that counts as a jolt. */
	private const val SHAKE_FORCE = 9f

	var script: Script? = null
	var decor: ViewGroup? = null
	var size = 0f
	/** Pixels per `dx` / `dy` unit: a 96 dp pet moves 1 dp per unit at the default speed. */
	var unit = 1f
	/** Milliseconds into the current tick, for drawing between ticks. */
	var acc = 0f

	/** The screen edges the body may reach (below the status bar, above the nav bar or keyboard). */
	var areaR = 0f
	var areaT = 0f
	var areaB = 0f
	private var areaAt = 0L

	private val pets = ArrayList<Pet>()
	private val frameCallback = Choreographer.FrameCallback { onFrame(it) }
	private var running = false
	private var lastNanos = 0L
	private var rootCheckAt = 0L

	private var sensors: SensorManager? = null
	private var joltAt = 0L
	private var shakeAt = 0L

	/** A shake is two hard jolts close together, so one bump of the phone does nothing. */
	private val shakeListener = object : SensorEventListener {
		override fun onSensorChanged(event: SensorEvent) {
			val (x, y, z) = event.values
			if (abs(sqrt(x * x + y * y + z * z) - SensorManager.GRAVITY_EARTH) < SHAKE_FORCE) return
			val now = SystemClock.uptimeMillis()
			val since = now - joltAt
			if (since < 80) return
			joltAt = now
			if (since > 500 || now - shakeAt < 200) return
			shakeAt = now
			runCatching { pets.forEach { it.shake() } }
		}

		override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
	}

	/** Listens once there is a window to take the context from. */
	private fun listenForShakes(context: Context) {
		if (sensors != null) return
		val manager = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return
		val accelerometer = manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return
		manager.registerListener(shakeListener, accelerometer, SensorManager.SENSOR_DELAY_GAME)
		sensors = manager
	}

	fun start() {
		if (!Settings.show) return
		if (script == null) {
			val text = resource("animation.json")?.use { it.readBytes().toString(Charsets.UTF_8) } ?: return
			script = Script.parse(text)
		}
		running = true
		lastNanos = 0
		Choreographer.getInstance().removeFrameCallback(frameCallback)
		Choreographer.getInstance().postFrameCallback(frameCallback)
		syncCount()
	}

	fun stopNow() {
		running = false
		Choreographer.getInstance().removeFrameCallback(frameCallback)
		pets.forEach { it.detach() }
		pets.clear()
		sensors?.unregisterListener(shakeListener)
		sensors = null
		decor = null
	}

	/** Matches the number of pets to the setting. */
	fun syncCount() {
		if (!running) return
		val want = Settings.count
		while (pets.size < want) {
			val pet = Pet()
			decor?.let { pet.attach(it) }
			pets.add(pet)
		}
		while (pets.size > want) pets.removeAt(pets.lastIndex).detach()
	}

	/** Brings every pet to the middle of the screen; they drop from there. */
	fun recenter() {
		Settings.show = true
		start()
		if (!ensureAttached()) return
		refreshArea(true)
		pets.forEach { it.recenter() }
	}

	/** Size or speed changed. */
	fun resize() {
		val old = size
		measure()
		pets.forEach { it.resized(old) }
		areaAt = 0
	}

	private fun measure() {
		size = dp(Settings.sizeDp.toFloat())
		unit = size / 96f * Settings.speed / 100f
		Sprites.load(size.toInt())
	}

	/** Finds Discord's window (looking through every window is slow, so twice a second) and puts the pets in it. */
	private fun ensureAttached(): Boolean {
		val now = SystemClock.uptimeMillis()
		if (decor != null && now - rootCheckAt < 500) return true
		rootCheckAt = now
		val root = windowRoots().filterIsInstance<ViewGroup>().maxByOrNull { it.width.toLong() * it.height } ?: return false
		listenForShakes(root.context)
		if (decor === root) return true
		decor = root
		measure()
		pets.forEach { it.attach(root) }
		return true
	}

	fun refreshArea(force: Boolean) {
		val now = SystemClock.uptimeMillis()
		val root = decor ?: return
		if (!force && now - areaAt < 400) return
		var top = 0
		var bottom = 0
		runCatching {
			val insets = root.rootWindowInsets
			if (insets != null) {
				if (Build.VERSION.SDK_INT >= 30) {
					val bars = insets.getInsets(WindowInsets.Type.systemBars())
					top = bars.top
					bottom = maxOf(bars.bottom, insets.getInsets(WindowInsets.Type.ime()).bottom)
				} else {
					@Suppress("DEPRECATION")
					top = insets.systemWindowInsetTop
					@Suppress("DEPRECATION")
					bottom = insets.systemWindowInsetBottom
				}
			}
		}
		areaR = root.width.toFloat()
		areaT = top.toFloat()
		areaB = (root.height - bottom).toFloat()
		areaAt = now
	}

	private fun onFrame(nanos: Long) {
		if (!running) return
		acc += if (lastNanos == 0L) 0f else ((nanos - lastNanos) / 1_000_000f).coerceAtMost(4f * TICK_MS)
		lastNanos = nanos
		runCatching {
			if (ensureAttached()) {
				while (acc >= TICK_MS) {
					acc -= TICK_MS
					pets.forEach { it.tick() }
				}
				pets.forEach { it.render() }
			}
		}.onFailure { android.util.Log.e("MahiroOyama", "frame failed", it) }
		if (running) Choreographer.getInstance().postFrameCallback(frameCallback)
	}
}
