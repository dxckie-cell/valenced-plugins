import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { useRef, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import type { FunctionComponent } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'

interface GradientProps {
	absolute?: boolean
	mix?: boolean
	wide?: boolean
	tall?: boolean
	style?: StyleProp<ViewStyle>
	gradientOverride?: unknown
}

interface GradientModule {
	default: FunctionComponent<GradientProps>
	CustomThemedGradient: unknown
	validateColors: unknown
}

/** Where a GIF sits: scaled about the screen's centre, then shifted. */
export interface Frame {
	zoom: number
	x: number
	y: number
}

/**
 * Draws a layer in a screen-sized box that is moved back by the layer's place on screen, then scaled and shifted by the frame.
 * shortcut: used only while a GIF with its own zoom or position is in use, since an earlier version of this box blanked the chat on some screens.
 */
function Framed({ props, Original, frame }: { props: GradientProps; Original: FunctionComponent<GradientProps>; frame: Frame }) {
	const ref = useRef<View>(null)
	const { width, height } = useWindowDimensions()
	const [pos, setPos] = useState({ x: 0, y: 0 })
	const measure = () =>
		ref.current?.measureInWindow((x, y) => {
			if (Number.isFinite(x) && Number.isFinite(y)) setPos(p => (p.x === x && p.y === y ? p : { x, y }))
		})

	return (
		<View
			ref={ref}
			collapsable={false}
			onLayout={measure}
			pointerEvents="none"
			style={[props.absolute ? StyleSheet.absoluteFill : props.style, props.wide && { width }, props.tall && { height }, { overflow: 'hidden' }]}
		>
			<View
				style={{
					position: 'absolute',
					top: -pos.y,
					left: -pos.x,
					width,
					height,
					transform: [{ translateX: frame.x }, { translateY: frame.y }, { scale: frame.zoom }],
				}}
			>
				<Original {...props} absolute wide={false} tall={false} style={undefined} />
			</View>
		</View>
	)
}

/**
 * Valenced draws the image in the server header from the header's own top-left corner, so it shows a bright,
 * shifted slice. Read off a phone: the screen's own layer is absolute only, the header's is absolute and tall.
 * That layer draws nothing, so the screen's own background shows through.
 * shortcut: any other plain tall layer goes too, narrow this if some screen loses its background.
 */
export function patchHeaderLayer(cleanup: (fn: () => void) => void, frame?: Frame) {
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				cleanup(
					instead(module, 'default', (args, Original) => {
						const [props] = args as [GradientProps]
						// Previews and swatches draw their own gradient and are not part of the screen.
						if (props.gradientOverride == null && !props.mix && props.tall) return null
						if (frame && props.gradientOverride == null) return <Framed props={props} Original={Original as FunctionComponent<GradientProps>} frame={frame} />
						return <Original {...props} />
					}),
				)
			},
			{ cached: true },
		),
	)
}
