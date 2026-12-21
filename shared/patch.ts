import { instead } from '@valenced/patcher'
import { reportError } from './report'

type Hook = (this: any, args: any[], original: any) => any

/**
 * `instead` that survives Discord objects whose own keys cannot be wrapped (Valenced 358.15 throws
 * "getOwnPropertyDescriptor trap result is not configurable"). It tries the prototype next, and gives
 * up quietly so the plugin still starts.
 */
export function insteadSafe(
	target: any,
	key: string,
	hook: Hook,
	options?: Parameters<typeof instead>[3],
): () => void {
	let first: unknown
	try {
		return instead(target, key, hook, options)
	} catch (e) {
		first = e
		// Try the prototype below.
	}
	const proto = Object.getPrototypeOf(target)
	// Never patch Object.prototype or Function.prototype: that would change every object in the app.
	if (
		proto &&
		proto !== Object.prototype &&
		proto !== Function.prototype &&
		Object.hasOwn(proto, key)
	) {
		try {
			return instead(proto, key, hook, options)
		} catch {
			// Skipped.
		}
	}
	// The function itself can be a proxy that Valenced's patcher cannot wrap, so swap it by hand.
	try {
		const original = target[key]
		if (typeof original !== 'function') throw first
		target[key] = function (this: any, ...args: any[]) {
			return hook.call(this, args, original)
		}
		const mine = target[key]
		return () => {
			if (target[key] === mine) target[key] = original
		}
	} catch {
		reportError(`Could not patch ${key}:`, first)
		return () => {}
	}
}
