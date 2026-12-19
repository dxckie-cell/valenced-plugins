import { getModules } from '@valenced/modules/finders'
import { withName, withProps } from '@valenced/modules/finders/filters'
import { Children, cloneElement, createElement, isValidElement, type ComponentType, type ReactElement } from 'react'
import { insteadSafe } from '../../../../shared/patch'
import { screenSlice } from '../../../../shared/clear-header'

/** The server header and the sticky category rows sit over the scrolling channel list. */
const covers = ['GuildInfoHeader', 'ChannelListStickyHeader']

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
								screenSlice(createElement(Gradient, { absolute: true })),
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
