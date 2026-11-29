import { getModules } from '@valenced/modules/finders'
import { createFilterGenerator } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { createElement } from 'react'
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

// The user a nameplate is drawn for. Discord passes it under different names in different places.
const userIdOf = (p: any): string | undefined =>
	p?.user?.id ?? p?.userId ?? p?.userID ?? p?.author?.id ?? p?.member?.userId ?? p?.id

function Override({ p, real, name }: { p: any; real: ComponentType<any>; name: string }) {
	const key = `${name}: ${Object.keys(p ?? {}).sort().join(', ')}`
	if (!seenProps.has(key)) {
		seenProps.add(key)
		status(`props:${key}`, `drew ${key}`)
	}

	const url = getOverrideUrl(userIdOf(p))
	if (!url) return createElement(real, p)

	return (
		<View style={StyleSheet.absoluteFill} pointerEvents="none">
			<Image source={{ uri: url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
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
	if (!user || typeof user !== 'object' || user.collectibles?.nameplate || !getOverrideUrl(user.id))
		return user

	try {
		injected.set(user, user.collectibles)
		user.collectibles = {
			...user.collectibles,
			nameplate: { sku_id: '0', asset: PLACEHOLDER_ASSET, label: '', palette: 'none' },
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
