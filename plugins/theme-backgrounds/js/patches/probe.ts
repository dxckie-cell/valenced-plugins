import { getModules } from '@valenced/modules/finders'
import { withName } from '@valenced/modules/finders/filters'
import { insteadSafe } from '../../../../shared/patch'
import { reportError } from '../../../../shared/report'

// TEMPORARY: what the channel list is made of, to find its scroll value.
const show = (o: any) =>
	o && typeof o === 'object' ? Object.keys(o).map(k => `${k}:${typeof o[k]}`).join(',') : String(o)
const names = ['GuildChannelsList', 'GuildChannels', 'FastList', 'ChannelsWrapper', 'CustomScrollView']

export function probeList(cleanup: (fn: () => void) => void) {
	const seen = new Set<string>()
	for (const name of names)
		cleanup(
			getModules(
				withName(name),
				(module: any) => {
					const key = typeof module.default === 'function' ? 'default' : undefined
					if (!key) return void reportError(`Probe ${name}: module keys ${show(module)}`)
					cleanup(
						insteadSafe(module, key, (args: any[], Original: any) => {
							const out = Original(...args)
							if (!seen.has(name)) {
								seen.add(name)
								const t = out?.type
								reportError(
									`Probe ${name}: props{${show(args[0])}} out=${typeof t === 'string' ? t : t?.displayName ?? t?.name} outProps{${show(out?.props)}}`,
								)
							}
							return out
						}),
					)
				},
				{ returnNamespace: true },
			),
		)
}
