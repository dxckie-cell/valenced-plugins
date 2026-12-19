import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { insteadSafe } from '../../../../shared/patch'
import { reportError } from '../../../../shared/report'

/**
 * Temporary: lists the names of Discord components that look like the server header or the channel list, to find
 * the one to fade. The list is reported once, in this plugin's error list. Remove after use.
 */
export function probeComponents(cleanup: (fn: () => void) => void) {
	const checked = new WeakSet<object>()
	const names = new Set<string>()
	const look = (type: any) => {
		if (typeof type !== 'function' && typeof type !== 'object') return
		if (!type || checked.has(type)) return
		checked.add(type)
		const name = String(type.displayName ?? type.name ?? type.render?.displayName ?? type.render?.name ?? '')
		if (/header|channellist|guildchannel|banner|channels|scroll|list/i.test(name) && names.size < 150) names.add(name)
	}
	for (const key of ['jsx', 'jsxs', 'jsxDEV', 'createElement']) {
		cleanup(
			getModules(
				withProps<any>(key),
				module => {
					if (typeof module[key] !== 'function') return
					cleanup(
						insteadSafe(module, key, function (this: any, args, original) {
							look(args[0])
							return Reflect.apply(original, this, args)
						}),
					)
				},
				{ cached: true },
			),
		)
	}
	const timer = setTimeout(() => reportError(`Probe: ${[...names].sort().join(', ')}`), 25000)
	cleanup(() => clearTimeout(timer))
}
