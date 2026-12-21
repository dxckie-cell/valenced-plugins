import {
	BADGES,
	getArtVersion,
	getDetails,
	getOrder,
	getReplaced,
	getVersion,
	hidesReal,
	ID_PREFIX,
	isHidden,
	learnTiers,
	replacesReal,
	setOrder,
	setReplaced,
} from './state'
import type { BadgeDefinition } from './state'

type Row = Record<string, any>

export const isRecord = (value: unknown): value is Row =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

export const isOurId = (id: unknown): id is string =>
	typeof id === 'string' && id.startsWith(ID_PREFIX)

export const findBadge = (id: unknown): BadgeDefinition | undefined =>
	isOurId(id) ? BADGES.find(badge => badge.id === id) : undefined

// The grid on the edit profile screen, in the order shown, and each real badge's name -> id so
// the profile (which may call the same badge by another id) can follow the same order.
let gridIds: string[] = []
const nameToId = new Map<string, string>()
// The same for icon file names, for badges the profile words differently ("Subscriber since ...").
const iconToId = new Map<string, string>()

const hashOf = (url: unknown) =>
	typeof url === 'string'
		? /([^/?#]+)\.[a-z]+(?:[?#]|$)/i.exec(url)?.[1]
		: undefined

function rememberGrid(list: unknown[]) {
	// Only the badges that are shown: the catalog also lists ones you don't have.
	gridIds = list
		.filter(item => !(isRecord(item) && item.owned === false))
		.map(item =>
			badgeIdOf(
				isRecord(item) && item.badge_id !== undefined
					? item.badge_id
					: item,
			),
		)
		.filter((id): id is string => Boolean(id))

	for (const item of list) {
		if (
			!isRecord(item) ||
			isOurId(item.badge_id) ||
			typeof item.name !== 'string'
		)
			continue
		const id = badgeIdOf(item.badge_id)
		if (!id) continue
		nameToId.set(item.name, id)

		const sources = [item, ...(Array.isArray(item.tiers) ? item.tiers : [])]
		for (const source of sources) {
			if (!isRecord(source)) continue
			for (const url of [
				source.simple_icon_url,
				source.simple_icon_raster_url,
				source.complex_icon_static_url,
			]) {
				const hash = hashOf(url)
				if (hash) iconToId.set(hash, id)
			}
		}
	}
}

// Some badges are replaced: Discord's own one is left out so there is only one of each. What it
// is called is learnt from the badge list and kept for next time.
interface ReplaceSource {
	ours: string
	name: string
	levels: string[]
	icons: string[]
	others?: string[]
	prefixes?: string[]
}

const REPLACE_SOURCES: ReplaceSource[] = [
	{
		ours: 'badges-spoof-account-age',
		name: 'Account Age',
		// Every level, so whichever one the real badge is on is left out.
		levels: [
			'Seed',
			'Sprout',
			'Sapling',
			'Bud',
			'Blossom',
			'Redwood',
			'Sequoia',
			'Bristlecone',
			'Stromatolite',
			'Primordial',
		],
		// The icon file of each level.
		icons: [
			'dda73966211a0c16533f8fcd9f1f27c27a628ef562927270e79df9b9c5e6cb12',
			'74e1884f930b0d69986f92aeea77d3ff3d3d00c540f386b63e6ebb382d5e927d',
			'217dab12dcb72d4c95f2863e9dddd5c42003345a001684ea55a736172f32eea1',
			'26b89419a4f562ab31a1a72eac04833aa1026af937f1d53c088ec258df3db84b',
			'1db184b6d10a61a37dc30efdc74d587560fac5291c8bb329977e93bb5a312602',
			'6b0f2ed5be272942eeabea3a0289027d164c7b1ce6a76166d1c928a57db762c5',
			'c095e3e73591843a22dc979d1fcfe3d6cf6841d1f51387d208d19f8bed01deb7',
			'867feeff5acd481c80bae557c586718fb5390bbaaa1cbde55fae296a7884e799',
			'a6f4c487be2aa012f41f1fba40e664f914ede9251f4b967d890ab5c065a29fb7',
			'1d8caace0299b12bcc469c35ce927e838abd9c645a22fe7c556f4394e57fa79b',
		],
	},
	{
		ours: 'badges-spoof-gifting',
		name: 'Gifting',
		levels: ['Patron', 'Champion', 'Luminary', 'Icon', 'Hero', 'Legend'],
		icons: [
			'ac305d1b9481f312ce4419e7f8296558',
			'8b7792c4f65953d3ff564f23429cb79e',
			'3119f5504b2cd09576a323908c7c3517',
			'64f2413c9b9803661322aaad25826b62',
			'77d65b1f210014a11eb1582ee06ab684',
			'7fe346cfc5da1340087d8759a9e7a395',
		],
	},
	{
		ours: 'badges-spoof-nitro',
		name: 'Nitro',
		levels: [
			'Starter',
			'Bronze',
			'Silver',
			'Gold',
			'Platinum',
			'Diamond',
			'Emerald',
			'Ruby',
			'Opal',
			'Nitro Starter',
			'Nitro Bronze',
			'Nitro Silver',
			'Nitro Gold',
			'Nitro Platinum',
			'Nitro Diamond',
			'Nitro Emerald',
			'Nitro Ruby',
			'Nitro Opal',
		],
		// Also what the profile calls it, and the icon file of each level and of plain Nitro.
		others: ['Discord Nitro'],
		prefixes: ['Subscriber since'],
		icons: [
			'0386191373eb17c272df',
			'9d4d362c62da3c985845',
			'8725fe12ada9afa51c1a',
			'746689c803e06be87705',
			'f3521e2861ff44a0384d',
			'f2b9b02fb22cc6459922',
			'ecf86e18838013c9d95a',
			'b4fc7a9c37ec2fae36e3',
			'f61ddf640d11d9bdfaf9de265eb862edf28986b659e545f293b54adf229433af',
		],
	},
	{
		ours: 'badges-spoof-streaming',
		name: 'Streaming',
		levels: [
			'Newcomer',
			'Fledgling',
			'Breakout',
			'Standout',
			'Trendsetter',
			'Headliner',
			'Star',
			'Sensation',
			'Visionary',
			'Phenomenon',
		],
		icons: [
			'30670da18925260946379b7fe10def26',
			'046ddc05551d3b91d269460956d81188',
			'dac8be3f227ad66655e402814c366f64',
			'852c0e2f5d2d73e75b1eabb286417acf',
			'f5e5b1a2820da1981084e4b719be72e7',
			'0b06966b175dc72c9b5eaea61003d530',
			'3ba1b4e528fdebfe49cd7021550e9826',
			'063ec3175b47664507d30feaf83dfa99',
		],
	},
	{
		ours: 'badges-spoof-game-time',
		name: 'Game Time',
		levels: [
			'Casual',
			'Recreational',
			'Dedicated',
			'Committed',
			'Serious',
			'Devoted',
			'Seasoned',
			'Ironclad',
			'Unshakeable',
			'Eternal',
		],
		icons: [
			'3efa50b9d9eff04c04a0bdd6e78b8dc0',
			'7f60a090de6cfe230bbc32c482fbaf2c',
			'054c89b927c8c8907ab652fb458fb97f',
			'452bbe19d924544ab70cfd8f3cc0e446',
			'269355d438e62bd1f45e127b34459caf',
			'feb9939317a21090e6dcdf410e3c3000',
			'db259eb9f31a389ff0aff009b704babb',
			'208e1bb66e311286cae364bc6f19277a',
			'be98f2d9a07ba288bf271b0757fbce6a',
			'7c57adf7939dd1132e02cb273ac07b96',
		],
	},
	{
		ours: 'badges-spoof-game-variety',
		name: 'Game Variety',
		levels: [
			'Sampler',
			'Dabbler',
			'Enthusiast',
			'Ranger',
			'Explorer',
			'Adventurer',
			'Voyager',
			'Maverick',
			'Polymath',
			'Universalist',
		],
		icons: [
			'f2e95dea497883ba979fbb7262df4fb1',
			'5df9e6c933a4255e2edd6030719da8c6',
			'1043a575492403efe4ec42efa451050c',
			'5816a47693a62f0529e53ed2fbc7f41c',
			'ce9ae4ae128db559173a0a29c49becd2',
			'b27e9974811d0c4e420724fc0e54b4b2',
			'68af20428336f8c018bab39206644d60',
			'33e5593de1a98a7b12aba93174357031',
		],
	},
	{
		ours: 'badges-spoof-server-boosting',
		name: 'Server Boosting',
		levels: [] as string[],
		icons: [
			'ca18353be0e57a2b3b3132fa1c08d6b4',
			'22f99ed6e34eaca48950254c70f8fe8d',
			'4a2618502278029ce88adeea179ed435',
			'fbafa6adb7c49a6a2c3822521ff2af2f',
			'0599f90e32c15b532647163edd72f70a',
			'e07c08cdc72bcc78b69c76d2c7ceb344',
			'c7f26927db5e7806790f4e968038630a',
			'c6d88d1d12afe03bdc4ebb747f8d196b',
			'd96ed283b74de75692487b7499fb8d09',
		],
	},
]

const REPLACES = REPLACE_SOURCES.map(r => ({
	...r,
	prefixes: r.prefixes ?? [],
	names: new Set([r.name, ...r.levels, ...(r.others ?? [])]),
	keys: new Set<string>(r.icons),
}))

let replacedLoaded = false

// Saved as "<our id>|<key>".
function loadReplaced() {
	if (replacedLoaded) return
	replacedLoaded = true
	for (const saved of getReplaced()) {
		const [ours, key] = saved.split('|')
		REPLACES.find(r => r.ours === ours)?.keys.add(key)
	}
}

const saveReplaced = () =>
	setReplaced(
		REPLACES.flatMap(r => [...r.keys].map(key => `${r.ours}|${key}`)),
	)

function learnReplaced(item: Row) {
	loadReplaced()
	const replace = REPLACES.find(r => r.name === item.name)
	if (!replace) return

	const before = replace.keys.size
	const id = badgeIdOf(item.badge_id)
	if (id) replace.keys.add(id)
	for (const source of [
		item,
		...(Array.isArray(item.tiers) ? item.tiers : []),
	]) {
		if (!isRecord(source)) continue
		for (const url of [
			source.simple_icon_url,
			source.simple_icon_raster_url,
			source.complex_icon_static_url,
		]) {
			const hash = hashOf(url)
			if (hash) replace.keys.add(hash)
		}
	}
	// Saved later, not while Discord is drawing.
	if (replace.keys.size !== before) setTimeout(saveReplaced, 0)
}

// The icon file names a catalog entry (and its levels) point to.
const iconHashes = (item: Row) =>
	[item, ...(Array.isArray(item.tiers) ? item.tiers : [])].flatMap(source =>
		isRecord(source)
			? [
					source.simple_icon_url,
					source.simple_icon_raster_url,
					source.complex_icon_static_url,
				].map(hashOf)
			: [],
	)

const matchesReal = (item: unknown, only?: string) => {
	if (!isRecord(item) || isOurId(item.badge_id ?? item.id)) return false
	loadReplaced()
	const id = badgeIdOf(item)
	const icons = [item.icon, ...iconHashes(item)].filter(
		(icon): icon is string => typeof icon === 'string',
	)
	return REPLACES.some(
		r =>
			(!only || r.ours === only) &&
			(r.names.has(item.name) ||
				r.names.has(item.description) ||
				(typeof item.description === 'string' &&
					r.prefixes.some(prefix =>
						item.description.startsWith(prefix),
					)) ||
				Boolean(id && r.keys.has(id)) ||
				icons.some(icon => r.keys.has(icon))),
	)
}

const isReplaced = (item: unknown) => replacesReal() && matchesReal(item)

// Ours takes the place the real one had in your order, until you move it yourself.
function inPlaceOfReal(id: string | undefined, known: Set<string>) {
	const replace = REPLACES.find(r => r.ours === id)
	if (!replace || known.has(id as string)) return id
	loadReplaced()
	return getOrder().find(saved => replace.keys.has(saved)) ?? id
}

// Moves a badge one place left (-1) or right (1) in the grid. Returns false if it can't.
export function moveBadge(id: string, delta: -1 | 1): boolean {
	const ids = [...gridIds]
	const from = ids.indexOf(id)
	const to = from + delta
	if (from < 0 || to < 0 || to >= ids.length) return false

	;[ids[from], ids[to]] = [ids[to], ids[from]]
	gridIds = ids // up to date at once, so a second move before Discord redraws is still right
	setOrder(ids)
	return true
}

export const isInGrid = (id: string) => gridIds.includes(id)

// The id of a badge in any of the shapes Discord passes around.
export const badgeIdOf = (item: unknown): string | undefined => {
	const id = isRecord(item)
		? (item.id ?? item.badgeId ?? item.badge_id)
		: item
	return typeof id === 'string' || typeof id === 'number'
		? String(id)
		: undefined
}

// Puts the badges in the order saved on this device. Badges not in it (new ones) go last.
// Discord's own order of its badges, learnt from its badge list (by name), for when no order is saved.
const defaultRank = new Map<string, number>()
const rankName = (value: unknown) =>
	String(value ?? '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '')

export const forgetDefaultOrder = () => defaultRank.clear()

function learnDefaultOrder(list: unknown[]) {
	for (const item of list) {
		if (!isRecord(item) || isOurId(item.badge_id ?? item.id)) continue
		const key = rankName(item.name ?? item.description)
		if (key && !defaultRank.has(key)) defaultRank.set(key, defaultRank.size)
	}
}

const defaultRankOf = (item: unknown): number => {
	if (!isRecord(item)) return Number.POSITIVE_INFINITY
	const id = item.badge_id ?? item.id
	const names: unknown[] = [(item as any).name, (item as any).description]
	if (isOurId(id)) {
		const badge = BADGES.find(entry => entry.id === id)
		if (badge) names.push(badge.name, (getDetails(badge.key) as any)?.name)
	}
	const ranks = names
		.map(name => defaultRank.get(rankName(name)))
		.filter((rank): rank is number => rank !== undefined)
	return ranks.length ? Math.min(...ranks) : Number.POSITIVE_INFINITY
}

function inSavedOrder<T>(
	list: T[],
	idOf: (item: T) => string | undefined,
): T[] {
	const order = getOrder()
	if (!order.length) {
		// No order saved: Discord's own order, with ours in the places of the badges they stand for.
		if (!defaultRank.size) return list
		const byRank = list
			.map((item, index) => ({ item, index }))
			.sort(
				(a, b) =>
					defaultRankOf(a.item) - defaultRankOf(b.item) ||
					a.index - b.index,
			)
			.map(({ item }) => item)
		return byRank.every((item, index) => item === list[index])
			? list
			: byRank
	}

	const rank = new Map(order.map((id, index) => [id, index]))
	const rankOf = (item: T) =>
		rank.get(idOf(item) ?? '') ?? Number.POSITIVE_INFINITY
	const sorted = list
		.map((item, index) => ({ item, index }))
		.sort((a, b) => rankOf(a.item) - rankOf(b.item) || a.index - b.index)
		.map(({ item }) => item)

	return sorted.every((item, index) => item === list[index]) ? list : sorted
}

// The badges to add, with or without the ones the user hid.
const active = (includeHidden: boolean) =>
	BADGES.filter(badge => includeHidden || !isHidden(badge.key))

// A badge as it is in the profile's badge list. `icon` is Discord's own icon file name, so the
// profile draws it the same way as a real badge.
const asBadge = (badge: BadgeDefinition) => ({
	id: badge.id,
	description: badge.name,
	icon: badge.icon,
	iconSrc: badge.url,
})

// A badge as it is in the "Customise your badges" list on the edit profile screen, and in the
// sheet that opens when it is tapped.
export const asCatalogBadge = (badge: BadgeDefinition) => {
	const details = getDetails(badge.key)

	return {
		requirements: [],
		tiers: [],
		current_tier: null,
		next_tier: null,
		...details,
		// Legacy badges say so first, as Discord does on other profiles.
		description: badge.phrase
			? `Legacy Badge\n${(details as any).description}`
			: (details as any).description,
		badge_id: badge.id,
		owned: true,
		hidden: isHidden(badge.key),
		// The sheet draws the icon bigger than a tile, so it has its own size.
		simple_icon_raster_url: badge.sheetUrl,
		complex_icon_static_url: badge.sheetUrl,
	}
}

// Discord compares these lists by reference, so the same input gives the same output until a
// setting changes. Returning a fresh list every time would make Discord re-render in a loop.
const memo = new WeakMap<
	object,
	Map<string, { version: number; result: unknown[] }>
>()

function cached(original: unknown[], kind: string, build: () => unknown[]) {
	const version = getVersion()
	let kinds = memo.get(original)
	if (!kinds) memo.set(original, (kinds = new Map()))

	const hit = kinds.get(kind)
	if (hit?.version === version) return hit.result

	const result = build()
	kinds.set(kind, { version, result })
	return result
}

// The list of badges on a profile, with ours added. Run it on the current user's list only.
export function withBadges(original: unknown[]): unknown[] {
	return cached(original, 'badges', () => {
		const native = hidesReal()
			? []
			: original.filter(
					item =>
						!(isRecord(item) && isOurId(item.id)) &&
						!isReplaced(item),
				)
		const ours = active(false)
			.filter(
				badge =>
					replacesReal() ||
					!original.some(item => matchesReal(item, badge.id)),
			)
			.map(asBadge)

		const merged = ours.length
			? [...native, ...ours]
			: native.length === original.length
				? original
				: native
		const known = new Set(getOrder())
		const ordered = inSavedOrder(merged, item => {
			const id = inPlaceOfReal(badgeIdOf(item), known)
			if (id && known.has(id)) return id

			// The same badge can have another id on the profile than in the edit list: go by name.
			const name = isRecord(item)
				? (item.description ?? item.name)
				: undefined
			const icon =
				isRecord(item) && typeof item.icon === 'string'
					? item.icon
					: undefined
			return (
				(typeof name === 'string' && nameToId.get(name)) ||
				(icon && iconToId.get(icon)) ||
				id
			)
		})
		return ordered
	})
}

// The badge catalog. The edit profile screen needs the hidden ones too, to show them dimmed.
export function withCatalog(
	original: unknown[],
	includeHidden: boolean,
): unknown[] {
	learnFrom(original)
	learnDefaultOrder(original)
	return cached(
		original,
		includeHidden ? 'catalog-all' : 'catalog-shown',
		() => {
			for (const item of original)
				if (
					isRecord(item) &&
					!isOurId(item.badge_id) &&
					typeof item.name === 'string'
				)
					learnReplaced(item)
			// The edit list keeps the real badges so they can still be moved; the profile's own list drops them.
			const ours = active(includeHidden)
				.filter(
					badge =>
						replacesReal() ||
						!original.some(
							item =>
								isRecord(item) &&
								item.owned !== false &&
								matchesReal(item, badge.id),
						),
				)
				.map(badge => asCatalogBadge(badge))
			const oursIds = new Set(ours.map(badge => badge.badge_id))
			// A real badge you don't own is dropped when ours stands in for it (no "Available to unlock" copy).
			const standsIn = (item: unknown) =>
				isRecord(item) &&
				item.owned === false &&
				REPLACES.some(
					r => oursIds.has(r.ours) && matchesReal(item, r.ours),
				)
			const native = hidesReal()
				? []
				: original.filter(
						item =>
							!(isRecord(item) && isOurId(item.badge_id)) &&
							!isReplaced(item) &&
							!standsIn(item),
					)

			const merged = ours.length
				? [...native, ...ours]
				: native.length === original.length
					? original
					: native
			const known = new Set(getOrder())
			const sorted = inSavedOrder(merged, item =>
				inPlaceOfReal(
					badgeIdOf(
						isRecord(item) && item.badge_id !== undefined
							? item.badge_id
							: item,
					),
					known,
				),
			)
			if (includeHidden) rememberGrid(sorted)
			return sorted
		},
	)
}

// The list without our hidden badges (and without the real ones when those are hidden). Same list back when none are hidden, so Discord sees no change.
export function withoutHidden(list: unknown[]): unknown[] {
	return cached(list, 'visible', () => {
		// Only your own list has ours in it. Anyone else's is left alone.
		if (
			!list.some(
				item => isRecord(item) && isOurId(item.badge_id ?? item.id),
			)
		)
			return list
		const kept = list.filter(item => {
			const ours = isRecord(item) && isOurId(item.badge_id ?? item.id)
			// "Hide my real badges" drops Discord's own from this list too.
			if (!ours) return !hidesReal()
			const found = findBadge(
				(item as Record<string, unknown>).badge_id ??
					(item as Record<string, unknown>).id,
			)
			return !(found && isHidden(found.key))
		})
		return kept.length === list.length ? list : kept
	})
}

// Keeps Discord's own levels of the badges ours replace, for their animated pictures.
export function learnFrom(list: unknown[]) {
	for (const item of list) {
		if (
			!isRecord(item) ||
			isOurId(item.badge_id) ||
			!Array.isArray(item.tiers)
		)
			continue
		for (const r of REPLACES) {
			if (matchesReal(item, r.ours))
				learnTiers(r.ours.replace(ID_PREFIX, ''), item.tiers)
		}
		// Discord may call the Boosting badge something else; go by the word.
		if (
			/boost/i.test(String(item.name ?? '')) &&
			!/nitro/i.test(String(item.name ?? ''))
		) {
			learnTiers('server-boosting', item.tiers)
		}
	}
}

// One catalog entry by id, the same object until a setting changes.
const entries = new Map<
	string,
	{ version: number; entry: ReturnType<typeof asCatalogBadge> }
>()

export function catalogEntry(badge: BadgeDefinition) {
	const version = getVersion() + getArtVersion() * 100_000
	const hit = entries.get(badge.id)
	if (hit?.version === version) return hit.entry

	const entry = asCatalogBadge(badge)
	entries.set(badge.id, { version, entry })
	return entry
}
