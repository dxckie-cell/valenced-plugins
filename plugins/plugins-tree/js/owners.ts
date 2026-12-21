import { host } from './group'
import type { RepoOwner } from './group'

// The repo list Plugin Browser keeps: each repo's address, GitHub source and owner's Discord ID.
const LIST =
	'https://raw.githubusercontent.com/k1ng0p/Plugin-Browser-Valenced/refs/heads/main/plugins/Repository-browser/js/plugin-browser-repos.json'

/** Repo owners by repo host. Empty when the list can't be downloaded, so the pictures fall back. */
export async function loadOwners(): Promise<Map<string, RepoOwner>> {
	const owners = new Map<string, RepoOwner>()
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), 10000)
	try {
		const res = await fetch(LIST, { signal: controller.signal })
		if (!res.ok) return owners
		const json = await res.json()
		for (const item of Array.isArray(json?.repos) ? json.repos : []) {
			// The file is third-party, so only digits and https addresses are kept.
			const discord = /^\d{15,25}$/.test(item?.discord)
				? item.discord
				: undefined
			const source = /^https:\/\//.test(item?.source)
				? item.source
				: undefined
			if (typeof item?.url === 'string' && (discord || source))
				owners.set(host(item.url), { discord, source })
		}
	} catch {
		// offline or malformed: the guess from the plugins' authors is used instead
	} finally {
		clearTimeout(timer)
	}
	return owners
}
