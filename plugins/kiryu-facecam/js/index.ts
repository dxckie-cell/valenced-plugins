import { stopActions } from './lib/actions'
import { DEFAULTS, setStorage } from './lib/state'
import { patchChat } from './patches/chat'
import SettingsPage from './ui/Settings'
import type { Settings } from './lib/state'

/** Port of nexpid's Kazum Kiryu Facecam for Revenge. */
export default plugin<{ jsonStorage: Settings }>({
	jsonStorage: { load: true, default: DEFAULTS },

	start(api) {
		// Enabling mid-session leaves the chat screen unpatched: ask for a reload instead.
		if (api.plugin.startedLate) {
			api.plugin.requireReload()
			return
		}

		setStorage(api.jsonStorage)
		api.cleanup(() => setStorage(undefined))
		api.cleanup(stopActions)

		try {
			api.cleanup(patchChat())
		} catch (e) {
			api.plugin.reportError(e)
		}
	},

	// Already-rendered chat screens still hold the wrapper.
	stop(api) {
		api.plugin.requireReload()
	},

	SettingsComponent: SettingsPage,
})
