import { before } from '@valenced/patcher'
import { useEffect, useRef, useState } from 'react'
import { Animated, Dimensions, Easing, Image, Keyboard, View } from 'react-native'
import { sendAction, subscribe } from '../lib/actions'
import { SPRITE } from '../lib/sprite'
import { useSettings } from '../lib/state'

/** Sprite sheet layout: 5 x 4 frames of 220 x 146. */
const COLS = 5
const ROWS = 4
export const WIDTH = 240
export const HEIGHT = Math.floor((146 / 220) * 240)

/** Where the frame rests and where it hides, as translateY from its aligned edge. */
function offsets(yPos: 'top' | 'middle' | 'bottom') {
	const screen = Dimensions.get('screen').height
	const gap = screen / 5
	if (yPos === 'top') return { shown: 40, hidden: -HEIGHT - gap }
	if (yPos === 'middle') return { shown: 0, hidden: -HEIGHT - screen }
	return { shown: -80, hidden: HEIGHT + gap }
}

/** One frame of the sprite sheet. */
export function Frame({ frame }: { frame: number }) {
	return (
		<View style={{ width: WIDTH, height: HEIGHT, overflow: 'hidden' }}>
			<Image
				source={{ uri: SPRITE }}
				resizeMode="stretch"
				style={{
					position: 'absolute',
					width: WIDTH * COLS,
					height: HEIGHT * ROWS,
					left: -(frame % COLS) * WIDTH,
					top: -Math.floor(frame / COLS) * HEIGHT,
				}}
			/>
		</View>
	)
}

/** Types make him look left or right; the chat input is found through the ChatView's `chatInputRef`. */
function useTexter(inputRef: any, open: boolean) {
	useEffect(() => {
		const input = inputRef?.current
		if (!input || typeof input.handleTextChanged !== 'function') return
		try {
			const unpatch = before(input, 'handleTextChanged', (args: any[]) => {
				if (args[0]) sendAction(Math.random() < 0.5 ? 'left' : 'right')
				return args // a before-hook must return the args
			})
			return () => void unpatch()
		} catch {}
	}, [inputRef, open]) // the ref fills in once the keyboard opens
}

export default function Kiryu({ chatInputRef }: { chatInputRef?: any; __kiryu?: boolean }) {
	const s = useSettings()
	const live = useRef(s)
	live.current = s

	const [frame, setFrame] = useState(0)
	const [open, setOpen] = useState(() => {
		try {
			return Keyboard.isVisible()
		} catch {
			return false
		}
	})
	useTexter(chatInputRef, open)

	const { shown, hidden } = offsets(s.yPos)
	const opacity = s.opacity / 10
	const pos = useRef(new Animated.Value(s.appearStyle === 'fly' ? hidden : shown)).current
	const fade = useRef(new Animated.Value(s.appearStyle === 'fade' ? 0 : opacity)).current
	const swing = useRef(new Animated.Value(0.5)).current
	const scale = useRef(new Animated.Value(1)).current

	useEffect(() => {
		const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false))
		const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true))
		const stop = subscribe(f => {
			if (f !== 'bounce') return setFrame(f)
			const { bounceEnabled, bounceMultiplier, bounceSpeed } = live.current
			if (!bounceEnabled) return
			scale.setValue(bounceMultiplier)
			Animated.timing(scale, { toValue: 1, duration: bounceSpeed, useNativeDriver: true }).start()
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
			Animated.timing(pos, {
				toValue: open ? shown : hidden,
				duration: s.appearSpeed,
				easing: open ? Easing.out(Easing.back(1.5)) : Easing.in(Easing.cubic),
				useNativeDriver: true,
			}).start()
		} else if (s.appearStyle === 'fade') {
			pos.setValue(shown)
			Animated.timing(fade, { toValue: open ? opacity : 0, duration: s.appearSpeed, useNativeDriver: true }).start()
		} else {
			pos.setValue(shown)
			fade.setValue(opacity)
		}
	}, [open, s.appearStyle, s.appearSpeed, s.yPos, opacity, pos, fade, shown, hidden])

	useEffect(() => {
		if (!s.swingEnabled) return swing.setValue(0.5)
		swing.setValue(0)
		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(swing, { toValue: 1, duration: s.swingSpeed, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
				Animated.timing(swing, { toValue: 0, duration: s.swingSpeed, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
			]),
		)
		loop.start()
		return () => loop.stop()
	}, [s.swingEnabled, s.swingSpeed, swing])

	return (
		<View
			pointerEvents="none"
			style={{
				position: 'absolute',
				left: 0,
				top: 0,
				width: '100%',
				height: '100%',
				flexDirection: 'row',
				justifyContent: s.xPos === 'left' ? 'flex-start' : s.xPos === 'right' ? 'flex-end' : 'center',
				alignItems: s.yPos === 'top' ? 'flex-start' : s.yPos === 'bottom' ? 'flex-end' : 'center',
			}}
		>
			<Animated.View
				style={{
					width: WIDTH,
					height: HEIGHT,
					zIndex: 100,
					opacity: fade,
					transform: [
						{ translateY: pos },
						{ rotate: swing.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '5deg'] }) },
						{ scale },
					],
				}}
			>
				<Frame frame={frame} />
			</Animated.View>
		</View>
	)
}
