import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { before } from '@valenced/patcher'
import * as React from 'react'
import { sendAction } from '../lib/actions'
import Kiryu from '../ui/Kiryu'

/**
 * Component names are minified, so intercept element creation instead: any element with a `chatInputRef`
 * prop (the ChatView) is swapped for a wrapper that renders the original plus Kiryu.
 */
export function patchChat(): () => void {
	const { createElement, createContext, useContext } = React
	const Inside = createContext(false)
	const wrappers = new WeakMap<any, any>()
	const unpatches: Array<() => void> = []
	const patch = (obj: any, key: string, fn: (args: any[]) => any[]) => {
		try {
			unpatches.push(before(obj, key, fn))
		} catch {}
	}

	const wrapperFor = (type: any) => {
		let W = wrappers.get(type)
		if (!W) {
			// No rest pattern: the build's swc panics on object rest patterns.
			W = (all: any) => {
				const props = { ...all }
				delete props.__kiryu
				const inner = createElement(type, { ...props, __kiryu: true })
				// nested elements carry the same props: only the outermost one adds Kiryu
				if (useContext(Inside)) return inner
				return createElement(
					Inside.Provider,
					{ value: true },
					inner,
					createElement(Kiryu, { chatInputRef: props.chatInputRef }),
				)
			}
			wrappers.set(type, W)
		}
		return W
	}

	const intercept = (args: any[]) => {
		const [type, props, ...rest] = args
		return typeof type !== 'string' &&
			type &&
			props?.chatInputRef &&
			!props.__kiryu
			? [wrapperFor(type), props, ...rest]
			: args // a before-hook must return the args
	}

	patch(React, 'createElement', intercept)
	const unsubJsx = getModules(withProps('jsx', 'jsxs'), (mod: any) => {
		const jsx = mod?.jsx ? mod : mod?.default
		for (const key of ['jsx', 'jsxs', 'jsxDEV'])
			if (typeof jsx?.[key] === 'function') patch(jsx, key, intercept)
	})

	// He nods when you send or edit a message.
	const unsubSend = getModules(
		withProps('sendMessage', 'receiveMessage'),
		(mod: any) => {
			const messaging = mod?.sendMessage ? mod : mod?.default
			for (const key of ['sendMessage', 'editMessage'])
				if (typeof messaging?.[key] === 'function')
					patch(messaging, key, args => {
						sendAction('nod', 100)
						return args
					})
		},
	)

	return () => {
		for (const off of [unsubJsx, unsubSend, ...unpatches]) {
			try {
				;(off as any)?.()
			} catch {}
		}
	}
}
