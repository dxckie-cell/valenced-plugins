import { before } from '@valenced/patcher'
import { useEffect, useRef, useState } from 'react'
// Namespace import: the build rewrites the `View` in `Animated.View` when `View` is also imported by name.
import * as RN from 'react-native'
import { sendAction, subscribe } from '../lib/actions'
import { SPRITE } from '../lib/sprite'
import { useSettings } from '../lib/state'

/** Sprite sheet layout: 5 x 4 frames of 220 x 146. */
const COLS = 5
const ROWS = 4
/** Frame size in px for a size setting in percent (100 = 240 wide). */
export function dims(size: number) {
	const width = Math.round((240 * size) / 100)
	return { width, height: Math.floor((146 / 220) * width) }
}

/** Where the frame rests and where it hides, as translateY from its aligned edge. */
function offsets(yPos: 'top' | 'middle' | 'bottom', HEIGHT: number) {
	const screen = RN.Dimensions.get('screen').height
	const gap = screen / 5
	if (yPos === 'top') return { shown: 40, hidden: -HEIGHT - gap }
	if (yPos === 'middle') return { shown: 0, hidden: -HEIGHT - screen }
	return { shown: -80, hidden: HEIGHT + gap }
}

/** One frame of the sprite sheet. */
export function Frame({ frame, size }: { frame: number; size: number }) {
	const { width, height } = dims(size)
	return (
		<RN.View style={{ width, height, overflow: 'hidden' }}>
			<RN.Image
				source={{ uri: SPRITE }}
				resizeMode="stretch"
				style={{
					position: 'absolute',
					width: width * COLS,
					height: height * ROWS,
					left: -(frame % COLS) * width,
					top: -Math.floor(frame / COLS) * height,
				}}
			/>
		</RN.View>
	)
}

/** Types make him look left or right; the chat input is found through the ChatView's `chatInputRef`. */
function useTexter(inputRef: any, open: boolean) {
	useEffect(() => {
		const input = inputRef?.current
		if (!input || typeof input.handleTextChanged !== 'function') return
		try {
			const unpatch = before(
				input,
				'handleTextChanged',
				(args: any[]) => {
					if (args[0])
						sendAction(Math.random() < 0.5 ? 'left' : 'right')
					return args // a before-hook must return the args
				},
			)
			return () => void unpatch()
		} catch {}
	}, [inputRef, open]) // the ref fills in once the keyboard opens
}

function Inner({ chatInputRef }: { chatInputRef?: any }) {
	const s = useSettings()
	const live = useRef(s)
	live.current = s

	const [frame, setFrame] = useState(0)
	const [open, setOpen] = useState(() => {
		try {
			return RN.Keyboard.isVisible()
		} catch {
			return false
		}
	})

	useTexter(chatInputRef, open)

	const { width: WIDTH, height: HEIGHT } = dims(s.size)
	const { shown, hidden } = offsets(s.yPos, HEIGHT)
	const opacity = s.opacity / 10
	const pos = useRef(
		new RN.Animated.Value(s.appearStyle === 'fly' ? hidden : shown),
	).current
	const fade = useRef(
		new RN.Animated.Value(s.appearStyle === 'fade' ? 0 : opacity),
	).current
	const swing = useRef(new RN.Animated.Value(0.5)).current
	const scale = useRef(new RN.Animated.Value(1)).current

	useEffect(() => {
		const hide = RN.Keyboard.addListener('keyboardDidHide', () =>
			setOpen(false),
		)
		const show = RN.Keyboard.addListener('keyboardDidShow', () =>
			setOpen(true),
		)
		const stop = subscribe(f => {
			if (f !== 'bounce') return setFrame(f)
			const { bounceEnabled, bounceMultiplier, bounceSpeed } =
				live.current
			if (!bounceEnabled) return
			scale.setValue(bounceMultiplier)
			RN.Animated.timing(scale, {
				toValue: 1,
				duration: bounceSpeed,
				useNativeDriver: true,
			}).start()
		})
		return () => {
			hide.remove()
			show.remove()
			stop()
		}
	}, [scale])

	useEffect(() => {
		if (s.appearStyle === 'fly') {
			fade.setValue(opacity)
			RN.Animated.timing(pos, {
				toValue: open ? shown : hidden,
				duration: s.appearSpeed,
				easing: open
					? RN.Easing.out(RN.Easing.back(1.5))
					: RN.Easing.in(RN.Easing.cubic),
				useNativeDriver: true,
			}).start()
		} else if (s.appearStyle === 'fade') {
			pos.setValue(shown)
			RN.Animated.timing(fade, {
				toValue: open ? opacity : 0,
				duration: s.appearSpeed,
				useNativeDriver: true,
			}).start()
		} else {
			pos.setValue(shown)
			fade.setValue(opacity)
		}
	}, [
		open,
		s.appearStyle,
		s.appearSpeed,
		s.yPos,
		opacity,
		pos,
		fade,
		shown,
		hidden,
	])

	useEffect(() => {
		if (!s.swingEnabled) return swing.setValue(0.5)
		// neutral -> right -> left -> neutral, so the loop restarts where it ends
		swing.setValue(0.5)
		const d = s.swingSpeed
		const loop = RN.Animated.loop(
			RN.Animated.sequence([
				RN.Animated.timing(swing, {
					toValue: 1,
					duration: d / 2,
					easing: RN.Easing.out(RN.Easing.sin),
					useNativeDriver: true,
				}),
				RN.Animated.timing(swing, {
					toValue: 0,
					duration: d,
					easing: RN.Easing.inOut(RN.Easing.sin),
					useNativeDriver: true,
				}),
				RN.Animated.timing(swing, {
					toValue: 0.5,
					duration: d / 2,
					easing: RN.Easing.in(RN.Easing.sin),
					useNativeDriver: true,
				}),
			]),
		)
		loop.start()
		return () => loop.stop()
	}, [s.swingEnabled, s.swingSpeed, swing])

	return (
		<RN.View
			pointerEvents="none"
			style={{
				position: 'absolute',
				left: 0,
				top: 0,
				width: '100%',
				height: '100%',
				flexDirection: 'row',
				justifyContent:
					s.xPos === 'left'
						? 'flex-start'
						: s.xPos === 'right'
							? 'flex-end'
							: 'center',
				alignItems:
					s.yPos === 'top'
						? 'flex-start'
						: s.yPos === 'bottom'
							? 'flex-end'
							: 'center',
			}}
		>
			<RN.Animated.View
				style={{
					width: WIDTH,
					height: HEIGHT,
					zIndex: 100,
					opacity: fade,
					transform: [
						{ translateY: pos },
						{
							rotate: swing.interpolate({
								inputRange: [0, 1],
								outputRange: ['-5deg', '5deg'],
							}),
						},
						{ scale },
					],
				}}
			>
				<Frame frame={frame} size={s.size} />
			</RN.Animated.View>
		</RN.View>
	)
}

// Several chat trees can be mounted at once (attachment picker, screens left on the stack under a forum post):
// the newest mounted Kiryu is the one shown.
const stack: object[] = []
const subs = new Set<() => void>()
const changed = () => subs.forEach(f => f())

export default function Kiryu(props: { chatInputRef?: any }) {
	const id = useRef({}).current
	const [, rerender] = useState(0)
	useEffect(() => {
		const sub = () => rerender(n => n + 1)
		stack.push(id)
		subs.add(sub)
		changed()
		return () => {
			stack.splice(stack.indexOf(id), 1)
			subs.delete(sub)
			changed()
		}
	}, [id])
	return stack[stack.length - 1] === id ? <Inner {...props} /> : null
}
