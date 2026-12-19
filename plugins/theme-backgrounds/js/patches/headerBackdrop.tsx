import { getModules } from '@valenced/modules/finders'
import { withName, withProps } from '@valenced/modules/finders/filters'
import { Children, cloneElement, createElement, isValidElement, useState, type ComponentType, type ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'
import { insteadSafe } from '../../../../shared/patch'
import { screenSlice } from '../../../../shared/clear-header'

/** The server header and the sticky category rows sit over the scrolling channel list. */
const covers = ['GuildInfoHeader', 'ChannelListStickyHeader']

const FADE = 48
const BANDS = 8
const DIM = 0.25

/**
 * The picture, dimmed a little to sit with the screen, whose bottom [FADE] px thin out in [BANDS] steps.
 * shortcut: stepped, not smooth (no gradient mask is installed), raise BANDS if the steps show.
 */
function Backdrop({ picture }: { picture: ReactElement }) {
	const [height, setHeight] = useState(0)
	const layer = (opacity: number, style: object) =>
		createElement(
			View,
			{ pointerEvents: 'none', style: [{ position: 'absolute', left: 0, right: 0, overflow: 'hidden', opacity }, style] },
			screenSlice(picture),
			createElement(View, { style: [StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: DIM }] }),
		)
	const step = FADE / BANDS
	return createElement(
		View,
		{ pointerEvents: 'none', style: StyleSheet.absoluteFill, onLayout: e => setHeight(e.nativeEvent.layout.height) },
		height > FADE && layer(1, { top: 0, bottom: FADE }),
		height > FADE &&
			Array.from({ length: BANDS }, (_, i) =>
				createElement(
					View,
					{ key: i, pointerEvents: 'none', style: { position: 'absolute', left: 0, right: 0, top: height - FADE + i * step, height: step, overflow: 'hidden' } },
					layer(1 - (i + 1) / (BANDS + 1), StyleSheet.absoluteFill as object),
				),
			),
	)
}

/**
 * The header surface is clear, so channels scrolling under it would show through. Each of these gets the
 * screen's own picture behind its content (undimmed, and not `tall` so the header-layer patch skips it), which hides the channels without a dark slab.
 */
export function patchHeaderBackdrop(cleanup: (fn: () => void) => void) {
	let gradient: { default: ComponentType<any> } | undefined
	cleanup(getModules(withProps<any>('CustomThemedGradient', 'validateColors'), module => void (gradient = module), { cached: true }))
	for (const name of covers) {
		cleanup(
			getModules(
				withName(name),
				(module: any) => {
					if (typeof module.default !== 'function') return
					cleanup(
						insteadSafe(module, 'default', (args, Original) => {
							const out = Original(...args) as ReactElement<{ children?: unknown }> | null
							// Read at render time: this is the gradient after the Backgrounds patch.
							const Gradient = gradient?.default
							if (!Gradient || !isValidElement(out)) return out
							return cloneElement(
								out,
								undefined,
								createElement(Backdrop, { picture: createElement(Gradient, { absolute: true }) }),
								...Children.toArray(out.props.children),
							)
						}),
					)
				},
				{ returnNamespace: true },
			),
		)
	}
}
