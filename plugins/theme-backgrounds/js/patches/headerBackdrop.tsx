import { getModules } from '@valenced/modules/finders'
import { withName, withProps } from '@valenced/modules/finders/filters'
import { Children, cloneElement, createElement, isValidElement, useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { insteadSafe } from '../../../../shared/patch'

/** The server header and the sticky category rows sit over the scrolling channel list. */
const covers = ['GuildInfoHeader', 'ChannelListStickyHeader']

// The channel list is a FastList; its scroll events tell the backdrop when to re-measure.
let lastScroll = 0
const SETTLE = 300

const FADE = 48
const BANDS = 8
const DIM = 0.25

/**
 * The picture, dimmed a little to sit with the screen, whose bottom [FADE] px thin out in [BANDS] steps.
 * The header scrolls with the list natively, which fires no layout event, so its place is re-measured every frame while the list scrolls.
 * shortcut: stepped, not smooth (no gradient mask is installed), raise BANDS if the steps show.
 * shortcut: any FastList scroll (also the server bar) wakes it, harmless but wasteful.
 */
function Backdrop({ picture }: { picture: ReactElement }) {
	const box = useRef<View>(null)
	const [at, setAt] = useState({ x: 0, y: 0, h: 0 })
	const { width, height } = useWindowDimensions()
	useEffect(() => {
		let frame = 0
		let timer: ReturnType<typeof setTimeout> | undefined
		const measure = () => {
			const view = box.current
			if (!view) return
			view.measureInWindow((x, y, _w, h) => {
				setAt(old => (old.x === x && old.y === y && old.h === h ? old : { x, y, h }))
				// Per frame while the list moves, ten times a second otherwise in case a scroll event is missed.
				if (Date.now() - lastScroll < SETTLE) frame = requestAnimationFrame(measure)
				else timer = setTimeout(measure, 100)
			})
		}
		measure()
		return () => {
			cancelAnimationFrame(frame)
			clearTimeout(timer)
		}
	}, [])
	const layer = (opacity: number, top: number, h: number, key?: number) =>
		createElement(
			View,
			{ key, pointerEvents: 'none', style: { position: 'absolute', left: 0, right: 0, top, height: h, overflow: 'hidden', opacity } },
			createElement(View, { pointerEvents: 'none', style: { position: 'absolute', left: -at.x, top: -(at.y + top), width, height } }, picture),
			createElement(View, { style: [StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: DIM }] }),
		)
	const step = FADE / BANDS
	const solid = at.h - FADE
	return createElement(
		View,
		{ ref: box, pointerEvents: 'none', style: StyleSheet.absoluteFill },
		solid > 0 && layer(1, 0, solid),
		solid > 0 && Array.from({ length: BANDS }, (_, i) => layer(1 - (i + 1) / (BANDS + 1), solid + i * step, step, i)),
	)
}

/**
 * The header surface is clear, so channels scrolling under it would show through. Each of these gets the
 * screen's own picture behind its content (undimmed, and not `tall` so the header-layer patch skips it), which hides the channels without a dark slab.
 */
export function patchHeaderBackdrop(cleanup: (fn: () => void) => void) {
	cleanup(
		getModules(
			withName('FastList'),
			(module: any) => {
				const proto = module.default?.prototype
				if (proto?.getScrollPositionFromEvent)
					cleanup(
						insteadSafe(proto, 'getScrollPositionFromEvent', function (this: unknown, args: unknown[], original: any) {
							lastScroll = Date.now()
							return original.apply(this, args)
						}),
					)
			},
			{ returnNamespace: true },
		),
	)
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
