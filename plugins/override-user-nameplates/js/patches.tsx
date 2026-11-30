import { getModules, lookupModule } from '@valenced/modules/finders'
import { createFilterGenerator, withName } from '@valenced/modules/finders/filters'
import { instead } from '@valenced/patcher'
import { createElement, useState } from 'react'
import { Image, View } from 'react-native'
import { getOverrideUrl, PLACEHOLDER_ASSET } from './state'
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

// Overridden users get a nameplate whose asset holds their id, because the rows receive
// only the nameplate (as { skuId, src, imgAlt, palette }) and not the user.
const assetFor = (id: string) => `${PLACEHOLDER_ASSET}${id}/`
const srcOf = (p: any): string => String(p?.nameplate?.src ?? p?.nameplate?.asset ?? '')
const userIdOf = (p: any): string | undefined =>
	srcOf(p).startsWith(PLACEHOLDER_ASSET)
		? srcOf(p).slice(PLACEHOLDER_ASSET.length).split('/')[0]
		: (p?.user?.id ?? p?.userId ?? p?.userID ?? p?.author?.id ?? p?.id)

const REACH = 0.7 // share of the row, from the right, the image covers
const STRENGTH = 0.55 // opacity at the right edge

// The mask fades the image in from the left. Without it the image is drawn flat.
let Gradient: any
let Mask: any
const maskParts = () => {
	if (!Gradient) [Gradient] = lookupModule(withName<any>('LinearGradient'))
	if (!Mask) [Mask] = lookupModule(withName<any>('MaskedView'))
	return Gradient && Mask ? { G: Gradient, M: Mask.default ?? Mask } : undefined
}

function Override({ p, real }: { p: any; real: ComponentType<any> }) {
	// Called before anything else, so the hooks run in the same order for every row.
	const [width, setWidth] = useState(0)

	const url = getOverrideUrl(userIdOf(p))
	const row = (real as any)(p)
	if (!url) return row

	// A theme can paint the row's card over anything drawn behind it, so the image goes on top.
	const full = width * REACH
	const parts = maskParts()
	const image = (
		<Image source={{ uri: url }} style={{ width: full, height: '100%' }} resizeMode="cover" />
	)
	const box = {
		position: 'absolute',
		top: 0,
		bottom: 0,
		left: width - full,
		width: full,
		opacity: STRENGTH,
	} as const

	return (
		<View
			style={{ width: '100%', height: p?.height ?? '100%' }}
			onLayout={e => setWidth(e.nativeEvent.layout.width)}
		>
			{row}
			{width > 0 && (
				// The wrapper blocks touches, since the mask view does not always pass `pointerEvents` on.
				<View pointerEvents="none" style={box}>
					{parts ? (
						<parts.M
							style={{ flex: 1 }}
							maskElement={
								<parts.G
									colors={['rgba(0,0,0,0)', 'rgba(0,0,0,1)']}
									start={{ x: 0, y: 0 }}
									end={{ x: 1, y: 0 }}
									style={{ flex: 1 }}
								/>
							}
						>
							{image}
						</parts.M>
					) : (
						image
					)}
				</View>
			)}
		</View>
	)
}

function patchComponents(cleanup: (...fns: Cleanup[]) => void) {
	const done = new WeakSet<object>()

	cleanup(
		getModules(
			withNameplateComponent(),
			(exports: any) => {
				const at = find(exports)
				if (!at || done.has(at[0])) return
				done.add(at[0])
				const [parent, key] = at
				cleanup(
					instead(parent, key, (args: any[], real: any) =>
						createElement(Override, { p: args[0], real }),
					),
				)
			},
			{ max: 20 },
		),
	)
}

// Overridden users get a placeholder nameplate, so Discord draws a nameplate row for them.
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
	cleanup(
		getStore('UserStore', store => {
			for (const key of ['getUser', 'getCurrentUser']) {
				cleanup(
					instead(store, key, (args: any[], original: (...a: any[]) => any) =>
						addPlaceholder(original(...args)),
					),
				)
			}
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
