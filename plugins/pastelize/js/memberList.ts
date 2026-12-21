import { Stores } from '@valenced/discord/flux'
import { insteadSafe } from '../../../shared/patch'
import { pastelHex } from './color'
import { getSettings } from './state'

// Stores must return the same object while nothing changed, or React re-renders forever
// ("Maximum update depth exceeded"). So each colored copy is cached on the original.
const cache = new WeakMap<object, { sig: string; value: any }>()
function cached<T extends object>(original: T, make: () => any): any {
	const { pastelizeAll, saturation, lightness } = getSettings()
	const sig = `${pastelizeAll}|${saturation}|${lightness}`
	const hit = cache.get(original)
	if (hit?.sig === sig) return hit.value
	const value = make()
	cache.set(original, { sig, value })
	return value
}

// Gives member list rows a pastel name color.
// shortcut: assumes rows look like { type: 'MEMBER', member: { colorString } }, check if the list stays uncolored.
export function patchMemberList(
	cleanup: (fn: () => void) => void,
	onError: (e: unknown) => void,
) {
	const store = (Stores as any).GuildMemberListStore

	// Many member list rows read the color from the member itself.
	const members = (Stores as any).GuildMemberStore
	if (typeof members?.getMember === 'function') {
		cleanup(
			insteadSafe(
				members,
				'getMember',
				function (this: unknown, args: any[], original: any) {
					const member = original.apply(this, args)
					const { memberListColors, pastelizeAll } = getSettings()
					if (
						!memberListColors ||
						!member ||
						(!pastelizeAll && member.colorString)
					)
						return member
					return cached(member, () => ({
						...member,
						colorString: pastelHex(args[1]),
					}))
				},
			),
		)
	}

	if (typeof store?.getRows !== 'function') return

	cleanup(
		insteadSafe(
			store,
			'getRows',
			function (this: unknown, args: any[], original: any) {
				const rows = original.apply(this, args)
				const { memberListColors, pastelizeAll } = getSettings()
				if (!memberListColors || !Array.isArray(rows)) return rows
				try {
					return cached(rows, () =>
						rows.map(row => {
							if (row?.type !== 'MEMBER') return row
							const target = row.member ?? row
							const id =
								target.userId ?? target.user?.id ?? target.id
							if (!id || (!pastelizeAll && target.colorString))
								return row
							const colored = {
								...target,
								colorString: pastelHex(id),
							}
							return row.member
								? { ...row, member: colored }
								: colored
						}),
					)
				} catch (e) {
					onError(e)
					return rows
				}
			},
		),
	)
}
