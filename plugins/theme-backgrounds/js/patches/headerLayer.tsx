import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { cloneElement, type FunctionComponent, type ReactElement } from 'react'
import { useWindowDimensions } from 'react-native'
import { useSyncedPictures, watchChannelChanges } from './gifSync'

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

/** Part of a GIF that fills the screen, as 0 to 1 shares of the picture. */
export interface GifCrop {
	left: number
	top: number
	width: number
	height: number
}

type Layer = ReactElement<{ children?: ReactElement<any> }> | null
type Original = FunctionComponent<GradientProps>

/**
 * Valenced draws the image in the server header from the header's own top-left corner, so it shows a bright,
 * shifted slice. Read off a phone: the screen's own layer is absolute only, the header's is absolute and tall.
 * That layer draws nothing, so the screen's own background shows through.
 * Previews and swatches draw their own gradient and are not part of the screen.
 * shortcut: any other plain tall layer goes too, narrow this if some screen loses its background.
 */
const hidden = (props: GradientProps) => props.gradientOverride == null && !props.mix && props.tall

/**
 * A server cannot crop a GIF, so the layer stays Valenced's own and only its picture is moved and stretched.
 * Which hooks run depends on the settings, which do not change until a reload, so the order of hooks is stable.
 */
function restretched(Original: Original, props: GradientProps, gif: GifCrop, width: number, height: number, sync: boolean) {
	const layer = Original(props) as Layer
	const image = layer?.props?.children
	if (!image?.props?.source) return layer
	const frame = {
		resizeMode: 'stretch',
		style: [
			image.props.style,
			{ left: (-gif.left * width) / gif.width, top: (-gif.top * height) / gif.height, width: width / gif.width, height: height / gif.height },
		],
	}
	// biome-ignore lint/correctness/useHookAtTopLevel: the same branch is taken for the whole session
	if (sync) return cloneElement(layer as ReactElement<any>, {}, ...useSyncedPictures(image, frame))
	return cloneElement(layer as ReactElement<any>, {}, cloneElement(image, frame))
}

export function patchHeaderLayer(cleanup: (fn: () => void) => void, gif?: GifCrop, sync = false) {
	if (gif && sync) watchChannelChanges(cleanup)
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				cleanup(
					instead(module, 'default', (args, Original) => {
						const [props] = args as [GradientProps]
						if (!gif) return hidden(props) ? null : <Original {...props} />
						const { width, height } = useWindowDimensions()
						if (hidden(props)) return null
						if (props.gradientOverride != null) return <Original {...props} />
						return restretched(Original, props, gif, width, height, sync)
					}),
				)
			},
			{ cached: true },
		),
	)
}
