/**
 * Shuffle for the override plugins: an image field `x` may have a pool `xPool` of links.
 * A pool of two or more gives the field another of its links at each start.
 */
export function shuffled<T extends object>(
	rows: T[],
	fields: string[],
	random = Math.random,
): T[] | undefined {
	let changed = false
	const next = rows.map(row => {
		const copy = { ...row } as Record<string, unknown>
		for (const field of fields) {
			const pool = copy[`${field}Pool`]
			if (!Array.isArray(pool) || pool.length < 2) continue
			const others = pool.filter(url => url !== copy[field])
			if (!others.length) continue
			copy[field] = others[Math.floor(random() * others.length)]
			changed = true
		}
		return copy as T
	})
	return changed ? next : undefined
}

/** Shuffles the saved overrides once. Patches read the storage live, so they see the pick. */
export async function shuffleStored(
	storage: {
		get: () => Promise<any>
		set: (value: any, emit?: boolean) => unknown
	},
	fields: string[],
) {
	const next = shuffled<object>((await storage.get())?.overrides ?? [], fields)
	if (next) await storage.set({ overrides: next }, true)
}
