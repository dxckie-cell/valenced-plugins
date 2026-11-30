import { cropRect, isAnimated } from './lib/crop'
import { currentBackgroundPath, hasCustomBackground } from './lib/native'
import { shuffleBackground, urlOf } from './lib/shuffle'
import { DEFAULTS, type Storage } from './lib/storage'
import { Dimensions } from 'react-native'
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
		const current = currentBackgroundPath()
		const bg = saved?.backgrounds?.find(b => isAnimated(b) && urlOf(b) === current)
		// A GIF is drawn by the plugin: no server can crop an animation, and the layers' copies need keeping in step.
		let gif
		if (bg) {
			const { width, height } = Dimensions.get('window')
			const r = cropRect(bg, width / height)
			gif = { left: r.left / bg.width, top: r.top / bg.height, width: r.width / bg.width, height: r.height / bg.height }
		}
		patchHeaderLayer(api.cleanup, gif)
		patchHeaderSurface(api.cleanup)
	},

	SettingsComponent: Settings,
})
