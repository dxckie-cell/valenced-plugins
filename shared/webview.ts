// Finds Discord's lazily loaded WebView component.

import { lookupModule } from '@valenced/modules/finders'
import { createFilterGenerator, FilterScopes, withProps } from '@valenced/modules/finders/filters'
import { getModuleDependencies, isModuleExportBad } from '@valenced/modules/metro'
import type { ComponentType } from 'react'

export interface WebViewProps {
	source: { uri: string }
	mediaPlaybackRequiresUserAction?: boolean
	injectedJavaScript?: string
	style?: unknown
	nestedScrollEnabled?: boolean
	scrollEnabled?: boolean
	bounces?: boolean
	overScrollMode?: 'never'
}

export type WebViewComponent = ComponentType<WebViewProps>

const ComponentObjectTypeof = /^Symbol\(react\.(forward_ref|memo|lazy)\)$/

/** Whether React accepts the value as an element type (catch-all proxies and elements are not). */
export const isComponent = (value: unknown): value is WebViewComponent => {
	if (typeof value === 'function') return true
	if (typeof value !== 'object' || value === null) return false

	try {
		return ComponentObjectTypeof.test(
			String((value as { $$typeof?: unknown }).$$typeof),
		)
	} catch {
		return false
	}
}

/** Discord's WebView is a forwardRef exported under `default` and `WebView`, whose `render` is the component. */
function resolveWebView(mod: unknown): WebViewComponent | undefined {
	if (isModuleExportBad(mod)) return

	const m = mod as {
		default?: { render?: unknown }
		WebView?: { render?: unknown }
	}

	try {
		return [
			m.default?.render,
			m.WebView?.render,
			m.default,
			m.WebView,
			m,
		].find(isComponent)
	} catch {
		return
	}
}

export interface LookupState {
	/** Module ID of `react-native`. */
	native?: number
	/** Modules the loose search has initialized. */
	loose: number
}

/** The loose search guesses, so it's limited in how many modules it may initialize. */
const MaxLooseCandidates = 400

/**
 * Discord loads modules lazily and doesn't load its WebView until something shows one, so `withProps` can't find it yet.
 * The WebView package's index module re-exports the module that has the component, which imports `react-native`.
 * Modules of that shape are initialized one by one until one exports a `WebView`.
 * The loose search doesn't require the `react-native` import.
 */
const withWebViewModule = createFilterGenerator<
	[loose: boolean, state: LookupState]
>(
	([loose, state], id, exports, initialized) => {
		if (initialized) {
			if (isModuleExportBad(exports)) return false
			if (typeof exports !== 'object' && typeof exports !== 'function')
				return false

			return 'WebView' in exports && resolveWebView(exports) !== undefined
		}

		// Compiled modules also depend on a few helpers, so an index module has a handful of dependencies
		const own = getModuleDependencies(id)
		if (!own || own.length > 4) return false

		const matches = own.some(dep => {
			const deps = getModuleDependencies(dep)
			if (!deps || deps.length < 4 || deps.length > 24) return false

			return (
				loose ||
				(state.native !== undefined && deps.includes(state.native))
			)
		})
		if (!matches) return false

		if (loose) {
			if (state.loose >= MaxLooseCandidates) return false
			state.loose++
		}

		return true
	},
	([loose]) => `shared.webview(${loose ? 'loose' : 'strict'})`,
	FilterScopes.Uninitialized | FilterScopes.Initialized,
)

export function findWebView(state: LookupState): WebViewComponent | undefined {
	const [, native] = lookupModule(withProps('AppRegistry', 'Linking')) as [
		unknown,
		number | undefined,
	]
	state.native = native

	for (const loose of [false, true]) {
		if (!loose && native === undefined) continue

		const found = lookupModule(withWebViewModule(loose, state), {
			returnNamespace: true,
		}) as unknown[]

		const WebView = resolveWebView(found[0])
		if (WebView) return WebView
	}
}
