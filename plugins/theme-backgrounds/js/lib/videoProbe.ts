import { lookupModule } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { UIManager } from 'react-native'

/**
 * Which video players this Discord has, as lines of text. A video background needs one, and the source I have
 * cannot show it, so the phone says. Native views by their usual names, then modules by the props a player has.
 */
export function probeVideo(): string {
	const lines: string[] = []
	for (const name of ['RCTVideo', 'RNCVideo', 'ExpoVideoView', 'VideoView', 'RCTVideoView', 'DCDVideo']) {
		let has = false
		try {
			has = Boolean(UIManager.hasViewManagerConfig?.(name) ?? UIManager.getViewManagerConfig?.(name))
		} catch {}
		lines.push(`native ${name}: ${has ? 'yes' : 'no'}`)
	}
	for (const props of [['resizeMode', 'paused', 'muted'], ['useVideoPlayer'], ['VideoView'], ['Video']]) {
		let found = ''
		try {
			const [exports, id] = lookupModule(withProps(...(props as [string]))) as [unknown, number | undefined]
			if (exports !== undefined) found = `yes (module ${id}, ${typeof exports})`
		} catch {}
		lines.push(`module with ${props.join(' + ')}: ${found || 'no'}`)
	}
	return lines.join('\n')
}
