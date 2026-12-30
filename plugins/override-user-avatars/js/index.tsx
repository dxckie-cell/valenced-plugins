import { lookupModule } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { shuffleStored } from '../../../shared/shuffle'
import { patchMenu } from './menu'
import { applyPatches } from './patches'
import { patchSelf, refreshSelf } from './self'
import { SettingsComponent } from './settings'
import { DEFAULT_SETTINGS, setStorage } from './state'
import type { Settings } from './state'

export default plugin<{ jsonStorage: Settings }>({
	// The overrides are stored in the plugin's own JSON storage.
	jsonStorage: { default: DEFAULT_SETTINGS, load: true },

	SettingsComponent,

	start(api) {
		const { jsonStorage, cleanup, unscoped } = api
		setStorage(jsonStorage)
		cleanup(() => setStorage(undefined))

		// Reads the overrides from disk if they are not in memory yet.
		shuffleStored(jsonStorage, ['url'])
			.then(refreshSelf)
			.catch(e =>
				console.error(
					'[override-user-avatars] could not read settings',
					e,
				),
			)

		applyPatches(
			(unscoped.discord as any).utils?.modules?.finders
				?.getModuleWithImportedPath,
			cleanup,
		)

		patchSelf(unscoped.discord.flux.getStore, cleanup)

		cleanup(
			patchMenu(jsonStorage, () => {
				// The plugin's page opens inside Discord's settings screens, so open those first.
				const root: any = lookupModule(
					withProps<any>('getRootNavigationRef'),
				)?.[0]
				;(root?.default ?? root)
					?.getRootNavigationRef?.()
					?.navigate('settings', 'OVERVIEW', { pop: true })
				setTimeout(
					() =>
						(api as any).pluginSettings.openPluginSettings(
							'dxckie.override-user-avatars',
						),
					50,
				)
			}),
		)
	},
})
