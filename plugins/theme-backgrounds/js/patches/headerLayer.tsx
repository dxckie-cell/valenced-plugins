import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { onFluxEventDispatched } from '@valenced/discord/flux'
import { cloneElement, type FunctionComponent, type ReactElement, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Animated, StyleSheet, useWindowDimensions } from 'react-native'

interface GradientProps {
	mix?: boolean
	tall?: boolean
	gradientOverride?: unknown
}

interface GradientModule {
	default: FunctionComponent<GradientProps>
	CustomThemedGradient: unknown
	validateColors: unknown
}

/**
 * Valenced draws the image in the server header from the header's own top-left corner, so it shows a bright,
 * shifted slice. Read off a phone: the screen's own layer is absolute only, the header's is absolute and tall.
 * That layer draws nothing, so the screen's own background shows through.
 * shortcut: any other plain tall layer goes too, narrow this if some screen loses its background.
 */
/** Part of a GIF that fills the screen, as 0 to 1 shares of the picture. */
export interface GifCrop {
	left: number
	top: number
	width: number
	height: number
}

// Every layer plays its own copy of a GIF, so copies drift apart. With sync on, a shared counter goes up when a layer
// appears or the channel changes, and each layer loads a fresh copy of its picture. The old copy stays on screen until
// the new one has loaded, so nothing flickers, and all new copies start in the same moment.
let epoch = 0
let bumpTimer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn))
const bumpSoon = () => {
	clearTimeout(bumpTimer)
	bumpTimer = setTimeout(() => {
		epoch++
		for (const fn of listeners) fn()
	}, 1200)
}

export function patchHeaderLayer(cleanup: (fn: () => void) => void, gif?: GifCrop, sync = false) {
	if (gif && sync) {
		cleanup(onFluxEventDispatched('CHANNEL_SELECT', payload => (bumpSoon(), payload)))
		cleanup(() => clearTimeout(bumpTimer))
	}
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				cleanup(
					instead(module, 'default', (args, Original) => {
						const [props] = args as [GradientProps]
						const { width, height } = useWindowDimensions()
						const wanted = useSyncExternalStore(subscribe, () => epoch)
						const [loaded, setLoaded] = useState(0)
						useEffect(() => { if (gif && sync) bumpSoon() }, [])
						const fade = useRef(new Animated.Value(0)).current
						useEffect(() => fade.setValue(0), [wanted])
						// Previews and swatches draw their own gradient and are not part of the screen.
						if (props.gradientOverride == null && !props.mix && props.tall) return null
						if (!gif || props.gradientOverride != null) return <Original {...props} />
						// A server cannot crop a GIF, so keep Valenced's own layer and only restretch its picture.
						const layer = Original(props) as ReactElement<{ children?: ReactElement<any> }> | null
						const image = layer?.props?.children
						if (!image?.props?.source) return layer
						const frame = {
							resizeMode: 'stretch',
							style: [
								image.props.style,
								{ left: -gif.left * width / gif.width, top: -gif.top * height / gif.height, width: width / gif.width, height: height / gif.height },
							],
						}
						// The fresh copy plays unseen until it has loaded, then fades in over the old one, so the restart is soft.
						const ready = loaded === wanted
						const target = StyleSheet.flatten(image.props.style)?.opacity ?? 1
						const fresh = (
							<Animated.Image
								{...image.props}
								{...frame}
								key={wanted}
								style={[frame.style, sync && !ready ? { opacity: Animated.multiply(fade, target) } : null]}
								onLoad={() =>
									setTimeout(() => Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }).start(() => setLoaded(wanted)), 200)
								}
							/>
						)
						const old = sync && !ready ? [cloneElement(image, { ...frame, key: `old${loaded}` })] : []
						return cloneElement(layer as ReactElement<any>, {}, ...old, fresh)
					}),
				)
			},
			{ cached: true },
		),
	)
}
