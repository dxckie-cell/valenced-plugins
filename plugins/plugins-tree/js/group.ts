export interface Entry {
	id: string
	name: string
	description: string
	repo: string
	icon?: string
	discordId?: string
}

export const SIDELOADED = 'Sideloaded'
export const BUILTIN = 'Built-in'

const byText = (a: string, b: string) =>
	a.localeCompare(b, undefined, { sensitivity: 'base' })

/** Keeps entries whose name, description, id or repo contains the query. */
export function filterEntries(entries: Entry[], query: string): Entry[] {
	const q = query.trim().toLowerCase()
	if (!q) return entries
	return entries.filter(({ id, name, description, repo }) =>
		[id, name, description, repo].some(text => text.toLowerCase().includes(q)),
	)
}

/** Repos A-Z, each with their plugins A-Z. */
export function groupByRepo(entries: Entry[]): [repo: string, plugins: Entry[]][] {
	const groups = new Map<string, Entry[]>()
	for (const entry of entries)
		groups.set(entry.repo, [...(groups.get(entry.repo) ?? []), entry])

	return [...groups]
		.map(([repo, list]): [string, Entry[]] => [
			repo,
			list.sort((a, b) => byText(a.name, b.name)),
		])
		.sort((a, b) => byText(a[0], b[0]))
}

// Trailing slashes and /index.json differ between a plugin's source and the repo list.
const host = (url: string) =>
	url
		.replace(/^\w+:\/\//, '')
		.replace(/\/index\.json\/*$/i, '')
		.replace(/\/+$/, '')

export interface Repo {
	url: string
	name: string | null
}

export interface Installed {
	internal?: boolean
	manifest: { id: string; icon?: string | null; author?: string }
	source?: { repo: string | null } | null
}

/**
 * Plugin ID to the group it belongs in, from where each plugin was installed.
 * Repos sharing a name get their host added.
 */
export function sourceLabels(repos: Repo[], installed: Installed[]): Map<string, string> {
	const label = (url: string) => {
		const name = repos.find(repo => host(repo.url) === host(url))?.name
		if (!name) return host(url)
		return repos.filter(repo => repo.name === name).length > 1
			? `${name} (${host(url)})`
			: name
	}
	return new Map(
		installed.map(({ internal, manifest, source }) => [
			manifest.id,
			internal ? BUILTIN : source?.repo ? label(source.repo) : SIDELOADED,
		]),
	)
}

/** First Discord ID in a manifest author string, like `Name <123456789012345678> (link)`. */
export const authorId = (author = '') => author.match(/<(\d{17,20})>/)?.[1]
