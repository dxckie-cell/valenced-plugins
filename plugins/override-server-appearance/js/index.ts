import { lookupModule } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { shuffleStored } from '../../../shared/shuffle'
import { DEFAULTS } from './lib/storage'
import { patchAppearance } from './patches/appearance'
import { patchMenu } from './patches/menu'
import { SettingsComponent } from './ui/Settings'
import type { Storage } from './lib/storage'

export default plugin<{ jsonStorage: Storage }>({
	jsonStorage: {
		load: true,
		default: DEFAULTS,
	},

	async start(api) {
		// The saved overrides load asynchronously, so wait for them before Discord draws any server.
		await shuffleStored(api.jsonStorage, ['icon', 'banner']).catch(() => {})
		api.cleanup(patchAppearance(api.jsonStorage))
		api.cleanup(
			patchMenu(api.jsonStorage, () => {
				// Same call Discord's own openUserSettings makes: navigate to its settings screens.
				const root: any = lookupModule(
					withProps<any>('getRootNavigationRef'),
				)?.[0]
				;(root?.default ?? root)
					?.getRootNavigationRef?.()
					?.navigate('settings', 'OVERVIEW', { pop: true })
				setTimeout(
					() =>
						(api as any).pluginSettings.openPluginSettings(
							'dxckie.override-server-appearance',
						),
					50,
				)
			}),
		)
	},

	SettingsComponent,
})
