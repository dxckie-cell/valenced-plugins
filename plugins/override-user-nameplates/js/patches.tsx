import { Tokens } from '@valenced/discord/common/tokens'
import { Stores } from '@valenced/discord/flux'
import { getModules, lookupModule } from '@valenced/modules/finders'
import { createFilterGenerator, withName } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { Children, cloneElement, createElement, isValidElement } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { getOverrideUrl, PLACEHOLDER_ASSET, status } from './state'
import type { ComponentType } from 'react'

type Cleanup = () => unknown

// Components Discord draws a nameplate with. Only PascalCase names, since hooks and getters
// (useX, getX) are called as plain functions and must not be swapped for an element.
// The You bar ones are left to the mlembar plugin.
const isNameplate = (name: unknown) =>
	typeof name === 'string' && /^[A-Z]\w*Nameplate/.test(name) && !/youbar/i.test(name)

// Finds the function to wrap inside an export: plain function, memo (`type`) or forwardRef (`render`).
function find(mod: any): [any, string] | undefined {
	for (const x of [mod, mod?.default]) {
		if (!x) continue
		if (isNameplate(x.type?.name ?? x.type?.displayName)) return [x, 'type']
		if (isNameplate(x.render?.name ?? x.render?.displayName)) return [x, 'render']
	}
	for (const [key, value] of Object.entries(mod ?? {}))
		if (typeof value === 'function' && isNameplate((value as any).name)) return [mod, key]
}

const withNameplateComponent = createFilterGenerator<[]>(
	(_, _id, exports) => {
		try {
			return !!exports && !!find(exports)
		} catch {
			return false
		}
	},
	() => 'dxckie.override-user-nameplates.component',
)

const seenProps = new Set<string>()

// Colour the card is drawn in, so the image can fade into it.
function cardColor() {
	const t = (Tokens as any).default ?? Tokens
	const theme = (Stores as any).ThemeStore?.theme ?? 'dark'
	const c = t.colors
	const color = c.BACKGROUND_SECONDARY ?? c.BACKGROUND_MOD_SUBTLE ?? c.BACKGROUND_TERTIARY
	return (color && t.internal.resolveSemanticColor(theme, color)) || '#1e1f22'
}

const clear = (c: string) =>
	/^#[0-9a-f]{6}$/i.test(c)
		? `${c}00`
		: /^#[0-9a-f]{8}$/i.test(c)
			? `${c.slice(0, 7)}00`
			: 'transparent'

let Gradient: any
const gradient = () => {
	if (!Gradient) [Gradient] = lookupModule(withName<any>('LinearGradient'))
	return Gradient
}

function Fade() {
	const G = gradient()
	if (!G) return null
	const c = cardColor()
	return (
		<G
			pointerEvents="none"
			colors={[c, clear(c)]}
			start={{ x: 0, y: 0 }}
			end={{ x: 0.7, y: 0 }}
			style={StyleSheet.absoluteFill}
		/>
	)
}

// Overridden users get a nameplate whose asset holds their id, because the rows receive
// only the nameplate and not the user.
const assetFor = (id: string) => `${PLACEHOLDER_ASSET}${id}/`
// The row gets the nameplate as { skuId, src, imgAlt, palette }, where `src` is the asset.
const srcOf = (p: any): string => String(p?.nameplate?.src ?? p?.nameplate?.asset ?? '')
const userIdOf = (p: any): string | undefined =>
	srcOf(p).startsWith(PLACEHOLDER_ASSET)
		? srcOf(p).slice(PLACEHOLDER_ASSET.length).split('/')[0]
		: (p?.user?.id ?? p?.userId ?? p?.userID ?? p?.author?.id ?? p?.id)

function Override({ p, real, name }: { p: any; real: ComponentType<any>; name: string }) {
	const key = `${name}: ${Object.keys(p ?? {}).sort().join(', ')}`
	if (!seenProps.has(key)) {
		seenProps.add(key)
		status(`props:${key}`, `drew ${key}`)
	}

	const id = userIdOf(p)
	const url = getOverrideUrl(id)
	const row = (real as any)(p)
	if (!url) return row

	const layer = (
		<View key="override-nameplate" style={styles.image} pointerEvents="none">
			<Image
				source={{ uri: url }}
				style={StyleSheet.absoluteFill}
				resizeMode="cover"
				onError={e => status('image', `image failed: ${e.nativeEvent?.error ?? 'unknown'}`)}
				onLoad={() => status('image', `image loaded: ${url}`)}
			/>
			<Fade />
		</View>
	)

	// The row paints an opaque card, so the image goes inside that card, under its content,
	// which is where Discord draws real nameplates.
	const inside = inject(row, layer)
	status('row:ours', `override row: id ${id}, ${inside ? 'inside the card' : 'card not found, behind row'}`)
	if (inside) return inside

	return (
		<View style={{ width: '100%', height: p?.height ?? '100%', overflow: 'hidden' }}>
			{layer}
			{row}
		</View>
	)
}

// Puts `layer` first inside the first element, up to 4 levels down, that has a background colour.
function inject(el: any, layer: any, depth = 0): any {
	if (!isValidElement<any>(el) || depth > 4) return
	const style = el.props.style
	const flat = StyleSheet.flatten(typeof style === 'function' ? style({ pressed: false }) : style)
	const kids = Children.toArray(el.props.children)

	if (flat?.backgroundColor) {
		const clip = { overflow: 'hidden' }
		return cloneElement(
			el,
			{ style: typeof style === 'function' ? (st: unknown) => [style(st), clip] : [style, clip] },
			layer,
			...kids,
		)
	}

	for (let n = 0; n < kids.length; n++) {
		const found = inject(kids[n], layer, depth + 1)
		if (found) return cloneElement(el, undefined, ...kids.map((k, m) => (m === n ? found : k)))
	}
}

const styles = StyleSheet.create({
	image: { position: 'absolute', top: 0, right: 0, bottom: 0, left: '30%' },
})

function patchComponents(cleanup: (...fns: Cleanup[]) => void) {
	status('component', 'nameplate components: waiting for Discord to load them')
	let patched = 0
	const done = new WeakSet<object>()

	cleanup(
		getModules(
			withNameplateComponent(),
			(exports: any) => {
				try {
					const at = find(exports)
					if (!at) return
					const [parent, key] = at
					if (done.has(parent)) return
					done.add(parent)

					const target = parent[key]
					const name = String(target?.name ?? target?.displayName ?? target?.type?.name ?? key)
					cleanup(
						instead(parent, key, (args: any[], real: any) =>
							createElement(Override, { p: args[0], real, name }),
						),
					)
					patched++
					status('component', `nameplate components: patched ${patched}`)
				} catch (e) {
					status('component', `nameplate components: could not patch (${(e as Error)?.message})`)
				}
			},
			{ max: 20 },
		),
	)
}

// Stores users without a nameplate get a placeholder one, so Discord draws a nameplate area for them.
const injected = new Map<any, any>()

function addPlaceholder(user: any) {
	if (
		!user ||
		typeof user !== 'object' ||
		!getOverrideUrl(user.id) ||
		user.collectibles?.nameplate?.asset?.startsWith?.(PLACEHOLDER_ASSET)
	)
		return user

	try {
		injected.set(user, user.collectibles)
		user.collectibles = {
			...user.collectibles,
			nameplate: { sku_id: '0', asset: assetFor(user.id), label: '', palette: 'none' },
		}
	} catch {
		// Frozen objects are left alone.
	}

	return user
}

function patchUserStore(
	getStore: (name: string, callback: (store: any) => void) => () => void,
	cleanup: (...fns: Cleanup[]) => void,
) {
	status('store', 'user store: waiting for Discord to load it')

	cleanup(
		getStore('UserStore', store => {
			let patched = 0
			for (const key of ['getUser', 'getCurrentUser']) {
				try {
					cleanup(
						instead(store, key, (args: any[], original: (...a: any[]) => any) =>
							addPlaceholder(original(...args)),
						),
					)
					patched++
				} catch {
					// Missing in this Discord version.
				}
			}
			status('store', patched ? 'user store: patched' : 'user store: could not patch')
		}),
	)
}

export function applyPatches(
	getStore: (name: string, callback: (store: any) => void) => () => void,
	cleanup: (...fns: Cleanup[]) => void,
) {
	patchComponents(cleanup)
	patchUserStore(getStore, cleanup)

	cleanup(() => {
		for (const [user, original] of injected) {
			try {
				user.collectibles = original
			} catch {
				// Nothing to restore.
			}
		}
		injected.clear()
	})
}
