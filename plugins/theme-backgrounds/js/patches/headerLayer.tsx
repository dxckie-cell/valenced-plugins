import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { cloneElement, type FunctionComponent, type ReactElement } from 'react'
import { useWindowDimensions } from 'react-native'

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

export function patchHeaderLayer(cleanup: (fn: () => void) => void, gif?: GifCrop) {
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				cleanup(
					instead(module, 'default', (args, Original) => {
						const [props] = args as [GradientProps]
						const { width, height } = useWindowDimensions()
						// Previews and swatches draw their own gradient and are not part of the screen.
						if (props.gradientOverride == null && !props.mix && props.tall) return null
						if (!gif || props.gradientOverride != null) return <Original {...props} />
						// A server cannot crop a GIF, so keep Valenced's own layer and only restretch its picture.
						const layer = Original(props) as ReactElement<{ children?: ReactElement<any> }> | null
						const image = layer?.props?.children
						if (!image?.props?.source) return layer
						return cloneElement(layer as ReactElement<any>, {}, cloneElement(image, {
							resizeMode: 'stretch',
							style: [
								image.props.style,
								{ left: -gif.left * width / gif.width, top: -gif.top * height / gif.height, width: width / gif.width, height: height / gif.height },
							],
						}))
					}),
				)
			},
			{ cached: true },
		),
	)
}
