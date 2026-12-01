import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import type { FunctionComponent } from 'react'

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

/**
 * Clears the server header over a background image, as the Backgrounds plugin does.
 * Valenced draws the image in the header from the header's own corner, so it shows a bright, shifted slice,
 * and dims the header's surface over it. The header's layer is the one that is absolute and tall (read off a phone).
 * It draws nothing, and its surface is made fully transparent, so the screen's own background shows through.
 * Previews and swatches draw their own gradient and are left alone.
 * shortcut: any other plain tall layer goes too, narrow this if some screen loses its background.
 */
export function clearServerHeader(cleanup: (fn: () => void) => void) {
	cleanup(
		getModules(
			withProps<GradientModule>('CustomThemedGradient', 'validateColors'),
			module => {
				cleanup(
					instead(module, 'default', (args, Original) => {
						const [props] = args as [GradientProps]
						return props.gradientOverride == null && !props.mix && props.tall ? null : Original(...args)
					}),
				)
			},
			{ cached: true },
		),
	)
	cleanup(
		getModules(
			withProps<TokensModule>('RawColor', 'SemanticColor'),
			tokens => {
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
