import { Dimensions } from 'react-native'
import { isGif, screenFrame } from './lib/crop'
import { currentBackgroundPath, hasCustomBackground } from './lib/native'
import { shuffleBackground, urlOf } from './lib/shuffle'
import { DEFAULTS, type Storage } from './lib/storage'
import { patchHeaderSurface } from './patches/header'
import { patchHeaderLayer } from './patches/headerLayer'
import Settings from './ui/Settings'

// Apply in settings writes the background override, which Valenced keeps on its own.
// The patch only fixes where that image sits in each layer, so it is skipped when no override is set.
export default plugin<{ jsonStorage: Storage }>({
	jsonStorage: {
		load: true,
		default: DEFAULTS,
	},

	async start(api) {
		// The saved list loads asynchronously.
		const saved = (await api.jsonStorage.get().catch(() => undefined)) as Storage | undefined
		if (saved?.shuffle) await shuffleBackground(saved.backgrounds ?? []).catch(() => {})
		if (!hasCustomBackground()) return
		// A GIF in use with its own zoom or position is drawn by the plugin, since no server can crop an animation.
		const current = currentBackgroundPath()
		const gif = saved?.backgrounds?.find(b => isGif(b.url) && urlOf(b) === current)
		const moved = gif && (gif.zoom !== 1 || gif.x !== 0.5 || gif.y !== 0.5)
		patchHeaderLayer(api.cleanup, moved ? screenFrame(gif, Dimensions.get('window')) : undefined)
		patchHeaderSurface(api.cleanup)
	},

	SettingsComponent: Settings,
})
