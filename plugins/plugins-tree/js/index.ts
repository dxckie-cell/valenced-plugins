import { onSettingsModulesLoaded } from '@valenced/discord/modules/settings'
import register from './register'
import { state } from './state'
import Tree from './Tree'

export default plugin({
	start({ cleanup, pluginSettings }) {
		state.pluginSettings = pluginSettings
		cleanup(onSettingsModulesLoaded(() => cleanup(register())))
	},
	stop() {
		state.pluginSettings = undefined
	},
	SettingsComponent: Tree,
})
