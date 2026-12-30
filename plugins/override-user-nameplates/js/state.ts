import type { JsonStorage } from '@valenced/json-storage'

export interface NameplateOverride {
	id: string
	url: string
	urlPool?: string[]
}

export interface Settings {
	overrides: NameplateOverride[]
}

export const DEFAULT_SETTINGS: Settings = { overrides: [] }

// Placeholder nameplate, only used so Discord draws a nameplate area for users who have
// none of their own. The real image comes from the override.
export const PLACEHOLDER_ASSET = 'override-user-nameplate/'

let storage: JsonStorage<Settings> | undefined

export function setStorage(value: JsonStorage<Settings> | undefined) {
	storage = value
}

export function getOverrides(): NameplateOverride[] {
	const cache = storage?.cache as Partial<Settings> | undefined
	return Array.isArray(cache?.overrides) ? cache.overrides : []
}

// Looked up at call time, so edits in settings apply without reloading.
export function getOverrideUrl(userId?: string): string | undefined {
	if (!userId) return undefined

	for (const entry of getOverrides()) {
		if (entry?.id?.trim() === userId && entry.url?.trim()) {
			return entry.url.trim()
		}
	}

	return undefined
}
