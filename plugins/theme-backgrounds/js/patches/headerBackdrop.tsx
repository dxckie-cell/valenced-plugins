import { getModules } from '@valenced/modules/finders'
import { withName, withProps } from '@valenced/modules/finders/filters'
import { Children, cloneElement, createElement, isValidElement, useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { insteadSafe } from '../../../../shared/patch'
import { reportError } from '../../../../shared/report'

/** The server header and the sticky category rows sit over the scrolling channel list. */
const probed = new Set<string>()
const covers = ['GuildInfoHeader', 'ChannelListStickyHeader']

const FADE = 48
const BANDS = 8
const DIM = 0.25

/**
 * The picture, dimmed a little to sit with the screen, whose bottom [FADE] px thin out in [BANDS] steps.
 * The header scrolls with the list by a transform, which fires no layout event, so its place on screen is polled every frame.
 * shortcut: stepped, not smooth (no gradient mask is installed), raise BANDS if the steps show.
 * shortcut: polls while mounted, swap for the list's scroll value if the battery cost shows.
 */
function Backdrop({ picture }: { picture: ReactElement }) {
	const box = useRef<View>(null)
	const [at, setAt] = useState({ x: 0, y: 0, h: 0 })
	const { width, height } = useWindowDimensions()
	useEffect(() => {
		let frame = 0
		const poll = () => {
			const view = box.current
			if (!view) return
			view.measureInWindow((x, y, _w, h) => {
				setAt(old => (old.x === x && old.y === y && old.h === h ? old : { x, y, h }))
				frame = requestAnimationFrame(poll)
			})
		}
		poll()
		return () => cancelAnimationFrame(frame)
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
							// TEMPORARY probe: what drives the header's scroll.
							if (!probed.has(name)) {
								probed.add(name)
								const show = (o: any) => (o && typeof o === 'object' ? Object.keys(o).map(k => `${k}:${typeof o[k]}${o[k]?.constructor?.name ? '/' + o[k].constructor.name : ''}`).join(',') : String(o))
								const st = (out as any)?.props?.style
								reportError(`Probe ${name}: props{${show(args[0])}} out=${typeof (out as any)?.type === 'string' ? (out as any).type : (out as any)?.type?.displayName ?? (out as any)?.type?.name} outProps{${show((out as any)?.props)}} style=${JSON.stringify(st, (_k, v) => (typeof v === 'function' ? 'fn' : v))?.slice(0, 400)}`)
							}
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
