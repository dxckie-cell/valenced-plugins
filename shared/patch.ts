import { instead } from '@valenced/patcher'
import { reportError } from './report'

type Hook = (this: any, args: any[], original: any) => any

/**
 * `instead` that survives Discord objects whose own keys cannot be wrapped (Valenced 358.15 throws
 * "getOwnPropertyDescriptor trap result is not configurable"). It tries the prototype next, and gives
 * up quietly so the plugin still starts.
 */
export function insteadSafe(target: any, key: string, hook: Hook): () => void {
	let first: unknown
	try {
		return instead(target, key, hook)
	} catch (e) {
		first = e
		// Try the prototype below.
	}
	const proto = Object.getPrototypeOf(target)
	// Never patch Object.prototype or Function.prototype: that would change every object in the app.
	if (proto && proto !== Object.prototype && proto !== Function.prototype && Object.hasOwn(proto, key)) {
		try {
			return instead(proto, key, hook)
		} catch {
			// Skipped.
		}
	}
	reportError(`Could not patch ${key}:`, first)
	return () => {}
}
