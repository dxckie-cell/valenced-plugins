import { after, before } from '@valenced/patcher'
import { React, ReactJSXRuntime } from '@valenced/react'

// Discord draws the media grid natively from the rows sent to the list, and a one-image grid is drawn
// as a plain full-width image. So a message with N images is sent as N rows with one image each.

type Row = { message?: any; index?: number; separatorBefore?: boolean }

const SPLIT = '-img'

export function splitRows(rows: Row[]): Row[] {
	const out: Row[] = []
	for (const row of rows) {
		const list = row?.message?.attachments
		if (!Array.isArray(list) || list.length < 2) {
			out.push(row)
			continue
		}
		const head = {
			...row,
			message: { ...row.message, attachments: [list[0]] },
		}
		const rest = list.slice(1).map((item: any, i: number) => ({
			...row,
			separatorBefore: false,
			message: {
				...row.message,
				// The list keys rows by message id, so repeated ids duplicate, drop and shuffle rows. The tap
				// handler turns this id back into the real message and image.
				id: `${row.message.id}${SPLIT}${i + 1}`,
				attachments: [item],
				// What a follow-up message from the same author carries, so the list draws no name header.
				isFirst: false,
				avatarURL: undefined,
				avatarDecorationURL: null,
				timestamp: undefined,
				timestampTooltip: undefined,
				timestampColor: undefined,
				timestampAccessibilityLabel: undefined,
				content: undefined,
				reactions: [],
				embeds: [],
				codedLinks: [],
				stickers: [],
			},
		}))
		// The chat list runs bottom-up, so the name header (head) goes last.
		out.push(...rest.reverse(), head)
	}
	// The native list also reads each row's position.
	return out.map((r, i) =>
		r && 'index' in r && r.index !== i ? { ...r, index: i } : r,
	)
}

export default plugin({
	start({ cleanup, plugin }) {
		// Wrap the chat's image tap handler so the viewer opens on the tapped image.
		const wrapped = new WeakMap<Function, Function>()
		const probe = (parent: any, key: string) => {
			try {
				cleanup(
					after(parent, key, (el: any) => {
						try {
							const props = el?.props
							if (!props || typeof el.type === 'string') return el
							for (const k of Object.keys(props).slice(0, 40)) {
								const fn = props[k]
								if (
									typeof fn !== 'function' ||
									!/TapImage/.test(fn.name)
								)
									continue
								let wrapper = wrapped.get(fn)
								if (!wrapper) {
									wrapper = function (
										this: any,
										...args: any[]
									) {
										try {
											const ev = args[0]
											const ne = ev?.nativeEvent
											const [id, n] = String(
												ne?.id,
											).split(SPLIT)
											if (n)
												args = [
													Object.create(ev, {
														nativeEvent: {
															value: {
																...ne,
																id,
																index: Number(
																	n,
																),
															},
														},
													}),
													...args.slice(1),
												]
										} catch {}
										return fn.apply(this, args)
									}
									wrapped.set(fn, wrapper)
								}
								props[k] = wrapper
							}
						} catch {}
						return el
					}),
				)
			} catch (e) {
				plugin.reportError(e)
			}
		}
		probe(ReactJSXRuntime, 'jsx')
		probe(ReactJSXRuntime, 'jsxs')
		probe(React, 'createElement')

		cleanup(
			before(JSON, 'stringify', (args: any) => {
				try {
					const a = args[0]
					// Any array holding a grouped message row; batches can start with date separators, so check every item.
					if (
						Array.isArray(a) &&
						a.length <= 500 &&
						a.some(r => r?.message?.attachments?.length > 1)
					)
						return [splitRows(a), ...args.slice(1)]
				} catch {}
				return args
			}),
		)
	},
})
