import TableRowAssetIcon from '@valenced/components/TableRowAssetIcon'
import {
	addSettingsItemToSection,
	refreshSettings,
	registerSettingsItems,
} from '@valenced/discord/modules/settings'
import Tree from './Tree'
import type { SettingsItem } from '@valenced/discord/modules/settings'

const KEY = 'PluginsTree'

const item: SettingsItem = {
	parent: null,
	type: 'route',
	IconComponent: () => <TableRowAssetIcon name="ChannelListIcon" />,
	useTitle: () => 'Plugins Tree',
	screen: { route: 'Plugins Tree', getComponent: () => Tree },
}

/** Adds a Plugins Tree row to Settings, right under Plugins. */
export default function register() {
	const unregister = registerSettingsItems({ [KEY]: item })
	const remove = addSettingsItemToSection('VALENCED', KEY, 2)
	refreshSettings()

	return () => {
		remove()
		unregister()
		refreshSettings()
	}
}
