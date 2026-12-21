import type { JsonStorage } from '@valenced/json-storage'

export interface Settings {
	/** 1-10, shown as a tenth. */
	opacity: number
	/** Percent of the default 240px width. */
	size: number
	xPos: 'left' | 'center' | 'right'
	yPos: 'top' | 'middle' | 'bottom'
	appearStyle: 'fly' | 'fade' | 'always'
	/** Milliseconds. */
	appearSpeed: number
	swingEnabled: boolean
	swingSpeed: number
	bounceEnabled: boolean
	bounceMultiplier: number
	bounceSpeed: number
}

export const DEFAULTS: Settings = {
	opacity: 10,
	size: 100,
	xPos: 'center',
	yPos: 'top',
	appearStyle: 'fly',
	appearSpeed: 500,
	swingEnabled: true,
	swingSpeed: 900,
	bounceEnabled: true,
	bounceMultiplier: 1.05,
	bounceSpeed: 100,
}

let storage: JsonStorage<Settings> | undefined

export function setStorage(value: JsonStorage<Settings> | undefined) {
	storage = value
}

const merge = (stored: unknown): Settings => ({
	...DEFAULTS,
	...((stored as Partial<Settings> | undefined) ?? {}),
})

/** For code outside React. */
export const getSettings = (): Settings => merge(storage?.cache)

/** Re-renders the caller when a setting changes. Call from a component. */
export function useSettings(): Settings {
	return merge(storage?.use())
}

export const saveSettings = (patch: Partial<Settings>) => storage?.set(patch)
