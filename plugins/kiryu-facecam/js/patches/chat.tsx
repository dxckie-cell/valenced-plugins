import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { before } from '@valenced/patcher'
import * as React from 'react'
import { sendAction } from '../lib/actions'
import Kiryu from '../ui/Kiryu'

declare const valenced: any

// The chat can render during boot, before `valenced` is ready: Kiryu waits until it is.
const ready = () => {
	try {
		return typeof valenced !== 'undefined' && !!valenced?.react
	} catch {
		return false
	}
}

/**
 * Puts Kiryu next to the chat screen. Component names aren't reliable (Discord 349+ minifies them),
 * so intercept element creation: any element carrying a `chatInputRef` prop (the ChatView) is swapped
 * for a wrapper that renders the original plus Kiryu.
 */
export function patchChat(): () => void {
	const wrappers = new WeakMap<any, any>()
	// Read once here: the wrapper below must not touch `valenced` while it renders.
	const { createElement, createContext, useContext } = React
	const Inside = createContext(false)

	const wrapperFor = (type: any) => {
		let W = wrappers.get(type)
		if (!W) {
			W = ({ __kiryu, ...props }: any) => {
				const inner = createElement(type, { ...props, __kiryu: true })
				// nested elements get the same props: only the outermost one adds Kiryu
				if (useContext(Inside) || !ready()) return inner
				return createElement(
					Inside.Provider,
					{ value: true },
					inner,
					createElement(Kiryu, { chatInputRef: props.chatInputRef, __kiryu: true }),
				)
			}
			wrappers.set(type, W)
		}
		return W
	}

	const intercept = (args: any[]) => {
		try {
			const [type, props, ...rest] = args
			if (typeof type !== 'string' && type && props && !props.__kiryu && props.chatInputRef)
				return [wrapperFor(type), props, ...rest]
		} catch {}
		return args // a before-hook must return the args
	}

	const unpatches: Array<() => void> = []
	const safePatch = (obj: any, key: string) => {
		try {
			unpatches.push(before(obj, key, intercept))
		} catch {}
	}

	safePatch(React, 'createElement')
	const unsub = getModules(withProps('jsx', 'jsxs'), (mod: any) => {
		const target = mod?.jsx ? mod : mod?.default
		for (const k of ['jsx', 'jsxs', 'jsxDEV']) if (typeof target?.[k] === 'function') safePatch(target, k)
	})

	// He nods when you send or edit a message.
	const unsubMessages = getModules(withProps('sendMessage', 'receiveMessage'), (found: any) => {
		const messaging = found?.sendMessage ? found : found?.default
		for (const key of ['sendMessage', 'editMessage']) {
			if (typeof messaging?.[key] !== 'function') continue
			try {
				unpatches.push(
					before(messaging, key, (args: any[]) => {
						sendAction('nod', 100)
						return args
					}),
				)
			} catch {}
		}
	})

	return () => {
		try {
			;(unsub as any)?.()
			;(unsubMessages as any)?.()
		} catch {}
		for (const u of unpatches) {
			try {
				u()
			} catch {}
		}
	}
}
