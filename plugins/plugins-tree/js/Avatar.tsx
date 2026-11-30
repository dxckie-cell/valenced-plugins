import { Stores } from '@valenced/discord/flux'
import { filters, lookupModule } from '@valenced/modules/finders'
import { useEffect, useState } from 'react'
import { Image } from 'react-native'
import { state } from './state'

const urls = new Map<string, Promise<string | null>>()

async function lookup(id: string) {
	let hash: string | null | undefined
	try {
		hash = Stores.UserStore?.getUser?.(id)?.avatar
	} catch {
		// the store may not know this user yet
	}
	if (hash === undefined) {
		const [http] = lookupModule(filters.withProps('HTTP', 'post'))
		hash = (await http.HTTP.get({ url: `/users/${id}` }))?.body?.avatar
	}
	return hash ? `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=64` : null
}

/** One lookup per author; a failed one is retried the next time it is asked for. */
function avatarUrl(id: string) {
	let url = urls.get(id)
	if (!url) {
		url = lookup(id).catch(() => {
			urls.delete(id)
			return null
		})
		urls.set(id, url)
	}
	return url
}

/** The author's Discord picture, or the plugin's own icon when there is none. */
export default function Avatar({ discordId, icon }: { discordId?: string; icon?: string }) {
	const [url, setUrl] = useState<string | null>(null)
	const [broken, setBroken] = useState(false)

	useEffect(() => {
		let live = true
		if (discordId) avatarUrl(discordId).then(found => live && setUrl(found))
		return () => {
			live = false
		}
	}, [discordId])

	if (url && !broken)
		return (
			<Image
				source={{ uri: url }}
				onError={() => setBroken(true)}
				style={{ width: 24, height: 24, borderRadius: 12 }}
			/>
		)
	const { PluginIcon } = state.pluginSettings!.components
	return <PluginIcon icon={icon} />
}
