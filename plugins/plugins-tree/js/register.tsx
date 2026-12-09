import TableRowAssetIcon from '@valenced/components/TableRowAssetIcon'
import {
	addSettingsItemToSection,
	refreshSettings,
	registerSettingsItems,
} from '@valenced/discord/modules/settings'
import { placeBefore } from './group'
import Tree from './Tree'
import type { SettingsItem } from '@valenced/discord/modules/settings'

const KEY = 'PluginsTree'
const THEMES = 'ValencedThemes'

const item: SettingsItem = {
	parent: null,
	type: 'route',
	IconComponent: () => <TableRowAssetIcon name="ChannelListIcon" />,
	useTitle: () => 'Plugins Tree',
	screen: { route: 'Plugins Tree', getComponent: () => Tree },
}

/**
 * Adds a Plugins Tree row to Settings, right above Themes.
 * Themes puts itself at position 2 when it loads, which may be after this, so the row is
 * placed again until Themes' row is there (about 10 seconds at most).
 */
export default function register() {
	const unregister = registerSettingsItems({ [KEY]: item })
	let remove: (() => void) | undefined
	let themesFound = false

	const place = () => {
		remove?.()
		remove = addSettingsItemToSection('VALENCED', items => {
			themesFound = items.includes(THEMES)
			return placeBefore(items, KEY, THEMES)
		})
		refreshSettings()
	}
	place()

	let tries = 0
	const timer = setInterval(() => {
		if (themesFound || ++tries > 20) clearInterval(timer)
		else place()
	}, 500)

	return () => {
		clearInterval(timer)
		remove?.()
		unregister()
		refreshSettings()
	}
}
