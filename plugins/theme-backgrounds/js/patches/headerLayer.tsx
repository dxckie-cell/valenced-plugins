import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { cloneElement } from 'react'
import { useWindowDimensions } from 'react-native'
import { isHeaderLayer } from '../../../../shared/clear-header'
import { insteadSafe as instead } from '../../../../shared/patch'
import { startSync, useSyncedPictures } from './gifSync'
import type { FunctionComponent, ReactElement } from 'react'
import type { GradientProps } from '../../../../shared/clear-header'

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
 * A server cannot crop a GIF, so the layer stays Valenced's own and only its picture is moved and stretched.
 */
function restretched(
	Original: Original,
	props: GradientProps,
	gif: GifCrop,
	width: number,
	height: number,
) {
	const layer = Original(props) as Layer
	const image = layer?.props?.children
	if (!image?.props?.source) return layer
	const frame = {
		resizeMode: 'stretch',
		style: [
			image.props.style,
			{
				left: (-gif.left * width) / gif.width,
				top: (-gif.top * height) / gif.height,
				width: width / gif.width,
				height: height / gif.height,
			},
		],
	}
	return (
		<SyncedLayer
			layer={layer as ReactElement<any>}
			image={image}
			frame={frame}
		/>
	)
}

/** Own component, so its hooks run on every render of the layer whether or not the layer has a picture. */
function SyncedLayer({
	layer,
	image,
	frame,
}: {
	layer: ReactElement<any>
	image: ReactElement<any>
	frame: { resizeMode: string; style: unknown[] }
}) {
	return cloneElement(layer, {}, ...useSyncedPictures(image, frame))
}

export function patchHeaderLayer(
	cleanup: (fn: () => void) => void,
	gif?: GifCrop,
) {
	if (gif) startSync(cleanup)
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				cleanup(
					instead(module, 'default', (args, Original) => {
						const [props] = args as [GradientProps]
						if (!gif)
							return isHeaderLayer(props) ? null : (
								<Original {...props} />
							)
						const { width, height } = useWindowDimensions()
						if (isHeaderLayer(props)) return null
						if (props.gradientOverride != null)
							return <Original {...props} />
						return restretched(Original, props, gif, width, height)
					}),
				)
			},
			{ cached: true },
		),
	)
}
