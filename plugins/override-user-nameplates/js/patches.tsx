import { getModules } from '@valenced/modules/finders'
import { createFilterGenerator } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { cloneElement, createElement, isValidElement } from 'react'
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

// Overridden users get a nameplate whose asset holds their id, because the rows receive
// only the nameplate and not the user.
const assetFor = (id: string) => `${PLACEHOLDER_ASSET}${id}/`
// The row gets the nameplate as { skuId, src, imgAlt, palette }, where `src` is the asset.
const srcOf = (p: any): string => String(p?.nameplate?.src ?? p?.nameplate?.asset ?? '')
const userIdOf = (p: any): string | undefined =>
	srcOf(p).startsWith(PLACEHOLDER_ASSET)
		? srcOf(p).slice(PLACEHOLDER_ASSET.length).split('/')[0]
		: (p?.user?.id ?? p?.userId ?? p?.userID ?? p?.author?.id ?? p?.id)

// The row paints its own opaque background over anything placed behind it, so the background
// is cleared on the first few levels of the element it returns.
function clearBackground(el: any, depth = 0): any {
	if (!isValidElement<any>(el) || depth > 3) return el
	const props: Record<string, unknown> = {}
	const style = el.props.style
	if (typeof style === 'function') {
		props.style = (state: unknown) => [style(state), transparent]
	} else if (StyleSheet.flatten(style)?.backgroundColor) {
		props.style = [style, transparent]
	}
	const kids = el.props.children
	if (isValidElement(kids)) props.children = clearBackground(kids, depth + 1)
	else if (Array.isArray(kids))
		props.children = kids.map((k: any) => clearBackground(k, depth + 1))
	return Object.keys(props).length ? cloneElement(el, props) : el
}

const transparent = { backgroundColor: 'transparent' }

function Override({ p, real, name }: { p: any; real: ComponentType<any>; name: string }) {
	const key = `${name}: ${Object.keys(p ?? {}).sort().join(', ')}`
	if (!seenProps.has(key)) {
		seenProps.add(key)
		status(`props:${key}`, `drew ${key}`)
	}

	const id = userIdOf(p)
	const url = getOverrideUrl(id)
	// Always called the same way, so the row's hooks run in this component in the same order.
	const row = (real as any)(url ? { ...p, nameplate: undefined } : p)
	if (!url) return row

	status('row:ours', `override row: id ${id}, height ${p?.height}`)
	return (
		<View style={{ width: '100%', height: p?.height ?? '100%', overflow: 'hidden' }}>
			<Image
				source={{ uri: url }}
				style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
				resizeMode="cover"
				pointerEvents="none"
				onError={e => status('image', `image failed: ${e.nativeEvent?.error ?? 'unknown'}`)}
				onLoad={() => status('image', `image loaded: ${url}`)}
			/>
			{clearBackground(row)}
		</View>
	)
}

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
