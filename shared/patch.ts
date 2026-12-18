import { instead } from '@valenced/patcher'

/**
 * `instead` that survives Discord objects whose own keys cannot be wrapped (Valenced 358.15 throws
 * "getOwnPropertyDescriptor trap result is not configurable"). It tries the prototype next, and gives
 * up quietly so the plugin still starts.
 */
export function insteadSafe(target: any, key: string, hook: (this: any, args: any[], original: any) => any): () => void {
	for (const parent of [target, Object.getPrototypeOf(target)]) {
		try {
			return instead(parent, key, hook)
		} catch {
			// Try the next target.
		}
	}
	return () => {}
}
