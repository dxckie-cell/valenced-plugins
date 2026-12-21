export interface Entry {
	id: string
	name: string
	description: string
	repo: string
	icon?: string
	discordId?: string
	repoUrl?: string
	enabled: boolean
	/** IDs this plugin's manifest depends on (built-ins like `valenced.api` included). */
	deps?: string[]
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
		[id, name, description, repo].some(text =>
			text.toLowerCase().includes(q),
		),
	)
}

/** Repos A-Z, each with their plugins A-Z. */
export function groupByRepo(
	entries: Entry[],
): [repo: string, plugins: Entry[]][] {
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
export const host = (url: string) =>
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
	manifest: {
		id: string
		icon?: string | null
		author?: string
		dependencies?: Record<string, unknown>
	}
	source?: { repo: string | null } | null
}

/**
 * Plugin ID to the group it belongs in, from where each plugin was installed.
 * Repos sharing a name get their host added.
 */
export function sourceLabels(
	repos: Repo[],
	installed: Installed[],
): Map<string, string> {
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

const GITHUB_OWNER = /^https:\/\/(?:github\.com\/([^/]+)|([^./]+)\.github\.io)/

/** A repo's known owner, from Plugin Browser's repo list. */
export interface RepoOwner {
	discord?: string
	source?: string
}

/**
 * Who to show for a repo: its listed owner, else the author of most of its plugins.
 * The GitHub avatar is the fallback picture.
 * shortcut: a repo outside the list with no majority author and no GitHub URL shows a plain icon.
 */
export function repoAvatar(
	plugins: Entry[],
	owner?: RepoOwner,
): { discordId?: string; githubUrl?: string } {
	const counts = new Map<string, number>()
	for (const { discordId } of plugins)
		if (discordId) counts.set(discordId, (counts.get(discordId) ?? 0) + 1)
	const [top, count = 0] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? []
	const github =
		owner?.source?.match(GITHUB_OWNER) ??
		plugins[0]?.repoUrl?.match(GITHUB_OWNER)
	return {
		discordId:
			owner?.discord ?? (count * 2 > plugins.length ? top : undefined),
		githubUrl: github
			? `https://github.com/${github[1] ?? github[2]}.png?size=64`
			: undefined,
	}
}

/** Inserts `key` right before `anchor`, or at `fallback` when the anchor isn't there. */
export function placeBefore(
	items: string[],
	key: string,
	anchor: string,
	fallback = 2,
) {
	const at = items.indexOf(anchor)
	const index = at < 0 ? fallback : at
	return [...items.slice(0, index), key, ...items.slice(index)]
}

/** Enabled flags from the saved plugin states, which are either `{ states }` or keyed by slot. */
export function enabledIds(saved: unknown, slot?: string): Set<string> {
	const root = (saved ?? {}) as Record<string, unknown>
	const states = (slot && root[slot]) || root.states || {}
	return new Set(
		Object.entries(states as Record<string, { enabled?: boolean }>)
			.filter(([, state]) => state?.enabled)
			.map(([id]) => id),
	)
}

export type Status = 'all' | 'on' | 'off'
export const NEXT_STATUS: Record<Status, Status> = {
	all: 'on',
	on: 'off',
	off: 'all',
}

/** Keeps only the plugins that are on or off; `all` keeps everything. */
export function filterStatus(entries: Entry[], status: Status): Entry[] {
	return status === 'all'
		? entries
		: entries.filter(p => p.enabled === (status === 'on'))
}
