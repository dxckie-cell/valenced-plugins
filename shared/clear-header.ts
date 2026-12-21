import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { insteadSafe as instead } from './patch'
import { reportError } from './report'
import type { FunctionComponent } from 'react'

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
			resolveSemanticColor(
				theme: unknown,
				color: object,
				context?: { gradient?: unknown },
			): string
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
export const isHeaderLayer = (props: GradientProps) =>
	props.gradientOverride == null && !props.mix && props.tall

/** Says so in the plugin's error list when a Discord module never turned up, which leaves the header as it was. */
function expect(name: string, cleanup: (fn: () => void) => void) {
	let found = false
	const timer = setTimeout(
		() =>
			found ||
			reportError(
				`${name} was not found, the server header stays as it is.`,
			),
		20000,
	)
	cleanup(() => clearTimeout(timer))
	return () => void (found = true)
}

/** The header's layer draws nothing, so the screen's own background shows through. */
function hideHeaderLayer(cleanup: (fn: () => void) => void) {
	const seen = expect('The gradient layer', cleanup)
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				seen()
				cleanup(
					instead(module, 'default', (args, Original) =>
						isHeaderLayer(args[0] as GradientProps)
							? null
							: Original(...args),
					),
				)
			},
			{ cached: true },
		),
	)
}

/** Valenced dims the header's surface over the image, which leaves a darker slab. This makes it fully transparent. */
export function clearHeaderSurface(cleanup: (fn: () => void) => void) {
	const seen = expect('The color tokens', cleanup)
	cleanup(
		getModules(
			withProps<TokensModule>('RawColor', 'SemanticColor'),
			tokens => {
				seen()
				const { internal } = tokens.default
				cleanup(
					instead(
						internal,
						'resolveSemanticColor',
						(args, original) => {
							const result = Reflect.apply(
								original,
								internal,
								args,
							) as string
							const [, color, context] = args
							// Only gradient surfaces, which are the ones drawn over the background image.
							if (
								context?.gradient &&
								/^#[0-9a-f]{8}$/i.test(result) &&
								internal.getSemanticColorName(color) ===
									'BACKGROUND_BASE_LOW'
							)
								return `${result.slice(0, 7)}00`
							return result
						},
					),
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
