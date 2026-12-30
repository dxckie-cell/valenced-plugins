import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { before } from '@valenced/patcher'
import * as React from 'react'
import { Settings } from './settings'
import { record } from './found'

export default plugin({
	SettingsComponent: Settings,

	start({ cleanup }) {
		const hook = (args: any[]) => {
			try {
				record(args[0], args[1])
			} catch {}
			return args
		}
		const safe = (obj: any, key: string) => {
			try {
				cleanup(before(obj, key, hook))
			} catch {}
		}

		safe(React, 'createElement')
		cleanup(
			getModules(withProps('jsx', 'jsxs'), (mod: any) => {
				const target = mod?.jsx ? mod : mod?.default
				for (const k of ['jsx', 'jsxs', 'jsxDEV'])
					if (typeof target?.[k] === 'function') safe(target, k)
			}),
		)
	},

	stop({ plugin }) {
		plugin.requireReload()
	},
})
