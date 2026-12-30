export interface ServerOverride {
	id: string
	icon: string
	banner: string
	iconPool?: string[]
	bannerPool?: string[]
}

export interface Storage {
	overrides: ServerOverride[]
}

export const DEFAULTS: Storage = { overrides: [] }
