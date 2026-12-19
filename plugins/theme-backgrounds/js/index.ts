import { cropRect, isAnimated } from './lib/crop'
import { currentBackgroundPath } from './lib/native'
import { shuffleBackground, urlOf } from './lib/shuffle'
import { DEFAULTS, type Storage } from './lib/storage'
import { Dimensions } from 'react-native'
import { clearHeaderSurface } from '../../../shared/clear-header'
import { setReporter } from '../../../shared/report'
import { patchHeaderBackdrop } from './patches/headerBackdrop'
import { probeList } from './patches/probe'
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
		// Patches that cannot be applied show up in this plugin's error list.
		setReporter(api.plugin)
		api.cleanup(() => setReporter(undefined))
		// The saved list loads asynchronously.
		const saved = (await api.jsonStorage.get().catch(() => undefined)) as Storage | undefined
		// Read before shuffle: shuffle saves the picture for the next start, and the one on screen is the old one.
		const live = currentBackgroundPath()
		if (saved?.shuffle) await shuffleBackground(saved.backgrounds ?? []).catch(() => {})
		if (live === undefined) return
		const bg = saved?.backgrounds?.find(b => isAnimated(b) && urlOf(b) === live)
		// A GIF is drawn by the plugin: no server can crop an animation, and the layers' copies need keeping in step.
		let gif
		if (bg) {
			const { width, height } = Dimensions.get('window')
			const r = cropRect(bg, width / height)
			gif = { left: r.left / bg.width, top: r.top / bg.height, width: r.width / bg.width, height: r.height / bg.height }
		}
		patchHeaderLayer(api.cleanup, gif)
		patchHeaderBackdrop(api.cleanup)
		probeList(api.cleanup)
		clearHeaderSurface(api.cleanup)
	},

	SettingsComponent: Settings,
})
