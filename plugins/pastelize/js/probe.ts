// TEMPORARY diagnostic: reports which components draw user rows (group DM member list), then gets removed.
import { before } from '@valenced/patcher'
import { React, ReactJSXRuntime } from '@valenced/react'

export function probeUserRows(cleanup: (fn: () => void) => void, report: (e: unknown) => void) {
	const seen = new Map<string, string>()
	let timer: ReturnType<typeof setTimeout> | undefined
	cleanup(() => clearTimeout(timer))

	const hook = (args: any[]) => {
		try {
			const [type, props] = args
			if (!props || typeof type === 'string' || seen.size >= 30) return args
			if (!(props.user?.id || props.userId)) return args
			const name = type?.displayName || type?.name || type?.type?.name || type?.render?.name || '?'
			if (seen.has(name)) return args
			const keys = Object.keys(props)
				.map(k => {
					const v = props[k]
					const t = typeof v
					return `${k}:${t === 'string' || t === 'number' ? `${t}=${String(v).slice(0, 12)}` : t}`
				})
				.join(',')
			seen.set(name, keys)
			clearTimeout(timer)
			timer = setTimeout(() => {
				report(new Error(`PROBE ${[...seen].map(([n, k]) => `${n}{${k}}`).join(' | ').slice(0, 3500)}`))
			}, 2500)
		} catch {}
		return args
	}

	for (const [parent, key] of [[ReactJSXRuntime, 'jsx'], [ReactJSXRuntime, 'jsxs'], [React, 'createElement']] as const) {
		try {
			cleanup(before(parent as any, key, hook))
		} catch (e) {
			report(e)
		}
	}
}
