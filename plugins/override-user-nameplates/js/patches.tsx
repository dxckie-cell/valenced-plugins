import { getModules, lookupModule } from '@valenced/modules/finders'
import { createFilterGenerator, withName } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { createElement, useState } from 'react'
import { Image, View } from 'react-native'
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

// shortcut: every strip is its own gif decoder, so the fade is rough; 8 lagged, 1 has no fade
const STRIPS = 3

// A mask lets one image fade smoothly. Without these two modules the strips below are used.
let Gradient: any
let Mask: any
const maskParts = () => {
	if (!Gradient) [Gradient] = lookupModule(withName<any>('LinearGradient'))
	if (!Mask) [Mask] = lookupModule(withName<any>('MaskedView'))
	return Gradient && Mask ? { G: Gradient, M: Mask.default ?? Mask } : undefined
}
const REACH = 0.7 // share of the row, from the right, the image covers
const STRENGTH = 0.55 // opacity at the right edge

function Override({ p, real, name }: { p: any; real: ComponentType<any>; name: string }) {
	// Called before anything else, so the hooks run in the same order for every row.
	const [width, setWidth] = useState(0)

	const key = `${name}: ${Object.keys(p ?? {}).sort().join(', ')}`
	if (!seenProps.has(key)) {
		seenProps.add(key)
		status(`props:${key}`, `drew ${key}`)
	}

	const id = userIdOf(p)
	const url = getOverrideUrl(id)
	const row = (real as any)(p)
	if (!url) return row

	const parts = maskParts()
	status('row:ours', `override row: id ${id}, ${parts ? 'smooth fade' : 'strips'}`)

	// A theme can paint the row's card over anything drawn behind it, so the image goes on top.
	// There is no mask to fade it, so it is cut into strips that get stronger towards the right.
	const full = width * REACH
	const strip = full / STRIPS
	if (parts) {
		const { G, M } = parts
		return (
			<View
				style={{ width: '100%', height: p?.height ?? '100%' }}
				onLayout={e => setWidth(e.nativeEvent.layout.width)}
			>
				{row}
				{width > 0 && (
					<M
						pointerEvents="none"
						style={{
							position: 'absolute',
							top: 0,
							bottom: 0,
							left: width - full,
							width: full,
							opacity: STRENGTH,
						}}
						maskElement={
							<G
								colors={['rgba(0,0,0,0)', 'rgba(0,0,0,1)']}
								start={{ x: 0, y: 0 }}
								end={{ x: 1, y: 0 }}
								style={{ flex: 1 }}
							/>
						}
					>
						<Image
							source={{ uri: url }}
							style={{ width: full, height: '100%' }}
							resizeMode="cover"
							onError={e => status('image', `image failed: ${e.nativeEvent?.error ?? 'unknown'}`)}
							onLoad={() => status('image', `image loaded: ${url}`)}
						/>
					</M>
				)}
			</View>
		)
	}
	return (
		<View
			style={{ width: '100%', height: p?.height ?? '100%' }}
			onLayout={e => setWidth(e.nativeEvent.layout.width)}
		>
			{row}
			{width > 0 &&
				Array.from({ length: STRIPS }, (_, n) => (
					<View
						key={n}
						pointerEvents="none"
						style={{
							position: 'absolute',
							top: 0,
							bottom: 0,
							left: width - full + n * strip,
							width: strip + 1,
							overflow: 'hidden',
							opacity: (STRENGTH * (n + 1)) / STRIPS,
						}}
					>
						<Image
							source={{ uri: url }}
							style={{ position: 'absolute', top: 0, bottom: 0, left: -n * strip, width: full }}
							resizeMode="cover"
							onError={e => status('image', `image failed: ${e.nativeEvent?.error ?? 'unknown'}`)}
							onLoad={() => status('image', `image loaded: ${url}`)}
						/>
					</View>
				))}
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
