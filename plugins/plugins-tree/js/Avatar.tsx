import { Stores } from '@valenced/discord/flux'
import { lookupModule } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { useEffect, useState } from 'react'
import { Image } from 'react-native'
import type { ReactNode } from 'react'

const urls = new Map<string, Promise<string | null>>()

async function lookup(id: string) {
	let hash: string | null | undefined
	try {
		hash = (Stores.UserStore as any)?.getUser?.(id)?.avatar
	} catch {
		// the store may not know this user yet
	}
	if (hash === undefined) {
		const [http] = lookupModule(withProps('HTTP', 'post'))
		hash = (await http?.HTTP.get({ url: `/users/${id}` }))?.body?.avatar
	}
	return hash
		? `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=64`
		: null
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

/** A Discord picture, then a fallback picture, then `fallback` when neither loads. */
export default function Avatar({
	discordId,
	githubUrl,
	fallback,
}: {
	discordId?: string
	githubUrl?: string
	fallback: ReactNode
}) {
	// undefined while the Discord lookup is running, null when there is no picture
	const [discordUrl, setDiscordUrl] = useState<string | null | undefined>(
		discordId ? undefined : null,
	)
	const [failed, setFailed] = useState(0)

	useEffect(() => {
		let live = true
		setDiscordUrl(discordId ? undefined : null)
		if (discordId)
			avatarUrl(discordId).then(found => live && setDiscordUrl(found))
		return () => {
			live = false
		}
	}, [discordId])

	useEffect(() => setFailed(0), [discordUrl])

	const urls = [discordUrl, githubUrl].filter((url): url is string => !!url)
	if (discordUrl === undefined || failed >= urls.length) return fallback
	return (
		<Image
			key={urls[failed]}
			source={{ uri: urls[failed] }}
			onError={() => setFailed(count => count + 1)}
			style={{ width: 24, height: 24, borderRadius: 12 }}
		/>
	)
}
