import { Tokens } from '@valenced/discord/common/tokens'
import { Stores } from '@valenced/discord/flux'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { Overlay } from './overlay'

// Resolves a Discord colour token for the current theme.
function color(name: string, fallback: string) {
	try {
		const t = (Tokens as any).default ?? Tokens
		const theme = (Stores as any).ThemeStore?.theme ?? 'dark'
		const token = t.colors[name]
		return (
			(token && t.internal.resolveSemanticColor(theme, token)) || fallback
		)
	} catch {
		return fallback
	}
}

// A sample member row with the nameplate on it, drawn like the real rows.
export function Preview({ url }: { url: string }) {
	const [width, setWidth] = useState(0)

	return (
		<View
			onLayout={e => setWidth(e.nativeEvent.layout.width)}
			style={{
				height: 64,
				margin: 16,
				borderRadius: 16,
				overflow: 'hidden',
				justifyContent: 'center',
				paddingHorizontal: 16,
				backgroundColor: color('BACKGROUND_SECONDARY', '#1e1f22'),
			}}
		>
			<Text
				style={{
					color: color('TEXT_DEFAULT', '#dbdee1'),
					fontSize: 16,
					fontWeight: '600',
				}}
			>
				Preview
			</Text>
			<Overlay url={url} width={width} />
		</View>
	)
}
