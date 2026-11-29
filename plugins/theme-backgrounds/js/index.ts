import { cropRect, isGif } from './lib/crop'
import { currentBackgroundPath, hasCustomBackground } from './lib/native'
import { shuffleBackground, urlOf } from './lib/shuffle'
import { DEFAULTS, type Storage } from './lib/storage'
import { patchHeaderSurface } from './patches/header'
import { Dimensions } from 'react-native'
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
		const current = currentBackgroundPath()
		const bg = saved?.backgrounds?.find(b => isGif(b.url) && urlOf(b) === current)
		let gif
		if (bg && (bg.zoom !== 1 || bg.x !== 0.5 || bg.y !== 0.5)) {
			const { width, height } = Dimensions.get('window')
			const r = cropRect(bg, width / height)
			gif = { left: r.left / bg.width, top: r.top / bg.height, width: r.width / bg.width, height: r.height / bg.height }
		}
		patchHeaderLayer(api.cleanup, gif, saved?.syncGifs)
		patchHeaderSurface(api.cleanup)
	},

	SettingsComponent: Settings,
})
