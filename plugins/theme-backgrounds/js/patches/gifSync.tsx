import { onFluxEventDispatched } from '@valenced/discord/flux'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Animated, StyleSheet } from 'react-native'
import type { ReactElement } from 'react'

// Every layer plays its own copy of a GIF, so copies drift apart. A shared counter goes up when a layer appears at
// start, and each layer then loads a fresh copy of its picture. That copy plays unseen until it has loaded,
// fades in over the old one, and all copies start in the same moment.
let epoch = 0
let bumpTimer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => (
	listeners.add(fn), () => void listeners.delete(fn)
)
const getEpoch = () => epoch

/** Waits for a quiet moment, so a burst of switches restarts the GIF once. */
const bumpSoon = () => {
	clearTimeout(bumpTimer)
	bumpTimer = setTimeout(() => {
		epoch++
		for (const fn of listeners) fn()
	}, 1200)
}

// The GIF restarts together when the app starts and when you go between DMs and a server. Changing channel or
// server within the same side restarts nothing, since loading a big GIF again makes the app stutter.
const WINDOW_MS = 8000
let startedAt = 0

export function startSync(cleanup: (fn: () => void) => void) {
	startedAt = Date.now()
	let inServer: boolean | undefined
	cleanup(
		onFluxEventDispatched<{ guildId?: unknown }>(
			'CHANNEL_SELECT',
			payload => {
				const now = Boolean(payload.guildId)
				if (now !== inServer) bumpSoon()
				inServer = now
				return payload
			},
		),
	)
	cleanup(() => clearTimeout(bumpTimer))
}

/** The picture of a layer, as the pictures to draw: the old copy while a fresh one fades in over it. */
export function useSyncedPictures(
	image: ReactElement<any>,
	frame: { resizeMode: string; style: unknown[] },
) {
	const wanted = useSyncExternalStore(subscribe, getEpoch)
	const [loaded, setLoaded] = useState(0)
	const [fade] = useState(() => new Animated.Value(0))
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
	useEffect(() => {
		if (Date.now() - startedAt < WINDOW_MS) bumpSoon()
		return () => clearTimeout(timer.current)
	}, [])
	useEffect(() => fade.setValue(0), [wanted, fade])

	const ready = loaded === wanted
	const target = StyleSheet.flatten(image.props.style)?.opacity ?? 1
	const fresh = (
		<Animated.Image
			{...image.props}
			{...frame}
			key={wanted}
			style={[
				frame.style,
				ready ? null : { opacity: Animated.multiply(fade, target) },
			]}
			onLoad={() => {
				timer.current = setTimeout(
					() =>
						Animated.timing(fade, {
							toValue: 1,
							duration: 500,
							useNativeDriver: true,
						}).start(() => setLoaded(wanted)),
					200,
				)
			}}
		/>
	)
	return ready
		? [fresh]
		: [
				<Animated.Image
					{...image.props}
					{...frame}
					key={`old${loaded}`}
				/>,
				fresh,
			]
}
