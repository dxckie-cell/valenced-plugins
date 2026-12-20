import { Design } from '@valenced/discord/design'
import { ScrollView, Text } from 'react-native'
import Slider from '../../../shared/ui/slider'
import { diag } from './diag'
import { defaults } from './store'
import type { PluginApi } from '@valenced/plugins/types'
import type { Options } from './store'

export function Settings({
	api,
}: {
	api: PluginApi<{ jsonStorage: Options }>
}) {
	const { TableRowGroup, TableSwitchRow } = Design as any
	const s = api.jsonStorage.use()
	if (!s) return null
	const scale = Math.min(1.5, Math.max(0.5, s.scale ?? defaults.scale))

	return (
		<ScrollView
			contentContainerStyle={{ padding: 16, paddingBottom: 64, gap: 16 }}
		>
			<TableRowGroup>
				<TableSwitchRow
					label="Server count"
					subLabel="Show the amount of servers you are in near the top of the guild list."
					value={s.servers ?? defaults.servers}
					onValueChange={(v: boolean) => api.jsonStorage.set({ servers: v })}
				/>
				<TableSwitchRow
					label="Online friend count"
					subLabel="Show the amount of friends currently online near the top of the guild list."
					value={s.online ?? defaults.online}
					onValueChange={(v: boolean) => api.jsonStorage.set({ online: v })}
				/>
			</TableRowGroup>
			<TableRowGroup title="Text size">
				<Slider
					label="Size"
					value={scale}
					min={0.5}
					max={1.5}
					step={0.05}
					format={v => `${v.toFixed(2).replace(/0$/, '')}x`}
					onChange={v => api.jsonStorage.set({ scale: Math.round(v * 100) / 100 })}
				/>
			</TableRowGroup>
			<TableRowGroup title="Diagnostics">
				<Text selectable style={{ color: '#9a9aa2', padding: 16, fontSize: 12 }}>
					{`Server list found: ${diag.fastList}\nList constants found: ${diag.constants}\nServer list renders patched: ${diag.patched}\nLists seen: ${[...diag.seen].join(', ') || 'none'}\nSections: ${diag.sections}\nProps: ${diag.props}\nRows: ${diag.rows}`}
				</Text>
			</TableRowGroup>
		</ScrollView>
	)
}
