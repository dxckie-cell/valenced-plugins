import { before } from '@valenced/patcher'
import { React, ReactJSXRuntime } from '@valenced/react'
import { pastelHex } from './color'
import { getSettings } from './state'

// Group DM and server member screens draw each person with a `UserRow` element that takes `usernameColor`.
// shortcut: matched by component name, check if these rows stay uncolored after a Discord update.
export function patchUserRows(
	cleanup: (fn: () => void) => void,
	report: (e: unknown) => void,
) {
	const hook = (args: any[]) => {
		try {
			const [type, props] = args
			if (!props?.user?.id || typeof type === 'string') return args
			const name =
				type?.displayName ||
				type?.name ||
				type?.type?.name ||
				type?.render?.name
			if (name !== 'UserRow') return args
			const { memberListColors, pastelizeAll } = getSettings()
			if (!memberListColors || (!pastelizeAll && props.usernameColor))
				return args
			return [
				type,
				{ ...props, usernameColor: pastelHex(props.user.id) },
				...args.slice(2),
			]
		} catch {
			return args
		}
	}

	for (const [parent, key] of [
		[ReactJSXRuntime, 'jsx'],
		[ReactJSXRuntime, 'jsxs'],
		[React, 'createElement'],
	] as const) {
		try {
			cleanup(before(parent as any, key, hook))
		} catch (e) {
			report(e)
		}
	}
}
