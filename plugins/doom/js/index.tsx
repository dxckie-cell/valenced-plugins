// Port of nexpid's Revenge plugin DOOM. The original ran js-dos and downloaded commercial games. This one opens Dwasm
// (GMH-Code's PrBoom+ WebAssembly port, GPL-2.0), which offers Freedoom, the DOOM shareware episode, your own WAD files,
// touch controls and saves.

import { useState } from 'react'
import { Text, useWindowDimensions, View } from 'react-native'
import { findWebView } from '../../../shared/webview'

const URL = 'https://dwasm.m-h.org.uk/'
/** Discord's page header, which the game cannot draw over. */
const HeaderHeight = 110

function Game() {
	const [WebView] = useState(() => findWebView({ loose: 0 }))
	const window = useWindowDimensions()
	const width = window.width
	const height = window.height - HeaderHeight

	if (!WebView) return <Text style={{ color: '#fff', padding: 16 }}>Discord's WebView was not found.</Text>

	// The game is wide: in portrait, turn it a quarter so it fills the screen when you hold the phone sideways.
	const turned = height > width
	return (
		<View style={{ width, height, backgroundColor: '#000' }}>
			<View
				style={
					turned
						? {
								position: 'absolute',
								width: height,
								height: width,
								left: (width - height) / 2,
								top: (height - width) / 2,
								transform: [{ rotate: '90deg' }],
							}
						: { width, height }
				}
			>
				<WebView
					source={{ uri: URL }}
					mediaPlaybackRequiresUserAction={false}
					style={{ flex: 1, backgroundColor: '#000' }}
				/>
			</View>
		</View>
	)
}

export default plugin({
	SettingsComponent: Game,
})
