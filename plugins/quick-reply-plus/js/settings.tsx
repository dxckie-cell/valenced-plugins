import { Design } from '@valenced/discord/design'
import { useState } from 'react'
import { ScrollView, Share } from 'react-native'
import { found } from './found'

export function Settings() {
	const { TableRowGroup, TableRow, Text } = Design as any
	const [list, setList] = useState(() => [...found].join('\n'))

	return (
		<ScrollView
			contentContainerStyle={{ padding: 16, paddingBottom: 64, gap: 16 }}
		>
			<TableRowGroup title="How to collect">
				<TableRow label="1. Wait for a message pop-up" />
				<TableRow label="2. Tap its reaction button" />
				<TableRow label="3. Come back and tap Share list" />
			</TableRowGroup>
			<TableRowGroup>
				<TableRow
					label="Share list"
					onPress={() => {
						const text = [...found].join('\n')
						setList(text)
						Share.share({ message: text || 'nothing found' })
					}}
				/>
			</TableRowGroup>
			<Text variant="body-xs/medium" color="text-muted" selectable>
				{list || 'Nothing found yet.'}
			</Text>
		</ScrollView>
	)
}
