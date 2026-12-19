import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { insteadSafe as instead } from './patch'
import { reportError } from './report'
import { createElement, type FunctionComponent, type ReactElement, type ReactNode, useRef, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'

interface GradientModule {
	default: FunctionComponent<GradientProps>
	CustomThemedGradient: unknown
	validateColors: unknown
}

interface TokensModule {
	RawColor: unknown
	SemanticColor: unknown
	default: {
		internal: {
			getSemanticColorName(color: object): string
			resolveSemanticColor(theme: unknown, color: object, context?: { gradient?: unknown }): string
		}
	}
}

export interface GradientProps {
	mix?: boolean
	tall?: boolean
	gradientOverride?: unknown
}

/**
 * Valenced draws a background image in the server header from the header's own corner, so it shows a bright,
 * shifted slice. The header's layer is the one that is absolute and tall (read off a phone).
 * Previews and swatches draw their own gradient and are left alone.
 * shortcut: any other plain tall layer counts too, narrow this if some screen loses its background.
 */
export const isHeaderLayer = (props: GradientProps) => props.gradientOverride == null && !props.mix && props.tall

/** Says so in the plugin's error list when a Discord module never turned up, which leaves the header as it was. */
function expect(name: string, cleanup: (fn: () => void) => void) {
	let found = false
	const timer = setTimeout(() => found || reportError(`${name} was not found, the server header stays as it is.`), 20000)
	cleanup(() => clearTimeout(timer))
	return () => void (found = true)
}

/**
 * Draws [children], a window-sized picture, as it lies under the screen: the picture is moved back by the
 * place this box has on screen. Painted in the header, it hides the channels that scroll under it, and looks like the background.
 */
function ScreenSlice({ children }: { children: ReactNode }) {
	const box = useRef<View>(null)
	const [at, setAt] = useState({ x: 0, y: 0 })
	const { width, height } = useWindowDimensions()
	return createElement(
		View,
		{
			ref: box,
			pointerEvents: 'none',
			style: [StyleSheet.absoluteFill, { overflow: 'hidden' }],
			onLayout: () => box.current?.measureInWindow((x, y) => setAt(old => (old.x === x && old.y === y ? old : { x, y }))),
		},
		createElement(View, { pointerEvents: 'none', style: { position: 'absolute', left: -at.x, top: -at.y, width, height } }, children),
	)
}

/** The header's layer as the screen's own picture, so it hides what scrolls under the header instead of showing a shifted slice. */
export const screenSlice = (picture: ReactElement | null) => createElement(ScreenSlice, null, picture)

/** The header's layer shows the same picture as the rest of the screen, lined up with it. */
function hideHeaderLayer(cleanup: (fn: () => void) => void) {
	const seen = expect('The gradient layer', cleanup)
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				seen()
				cleanup(
					instead(module, 'default', (args, Original) => (isHeaderLayer(args[0] as GradientProps) ? screenSlice(createElement(Original, { ...(args[0] as GradientProps), mix: true })) : Original(...args))),
				)
			},
			{ cached: true },
		),
	)
}

/** Valenced dims the header's surface over the image, which leaves a dark slab. This makes it fully transparent: the header's layer already paints the picture. */
export function clearHeaderSurface(cleanup: (fn: () => void) => void) {
	const seen = expect('The color tokens', cleanup)
	cleanup(
		getModules(
			withProps<TokensModule>('RawColor', 'SemanticColor'),
			tokens => {
				seen()
				const { internal } = tokens.default
				cleanup(
					instead(internal, 'resolveSemanticColor', (args, original) => {
						const result = Reflect.apply(original, internal, args) as string
						const [, color, context] = args
						// Only gradient surfaces, which are the ones drawn over the background image.
						if (context?.gradient && /^#[0-9a-f]{8}$/i.test(result) && internal.getSemanticColorName(color) === 'BACKGROUND_BASE_LOW')
							return `${result.slice(0, 7)}00`
						return result
					}),
				)
			},
			{ cached: true },
		),
	)
}

/** Clears the server header over a background image, as the Backgrounds plugin does. */
export function clearServerHeader(cleanup: (fn: () => void) => void) {
	hideHeaderLayer(cleanup)
	clearHeaderSurface(cleanup)
}
