/** Names of components that could belong to the message pop-up. Only names and prop names are kept, never values. */
export const found = new Set<string>()

const LIMIT = 150

export function record(type: any, props: any) {
	if (!props || typeof type === 'string' || found.size >= LIMIT) return
	const name: string =
		type?.displayName ??
		type?.name ??
		type?.type?.displayName ??
		type?.type?.name ??
		type?.render?.name ??
		''
	const label = props.accessibilityLabel
	const reacts = typeof label === 'string' && /react|reply/i.test(label)
	if (!reacts && !/notif|toast|reaction|popup|inapp/i.test(name)) return
	found.add(
		`${name || '?'}${reacts ? ` "${label}"` : ''} {${Object.keys(props).join(',')}}`,
	)
}
