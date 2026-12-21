import Page from '@valenced/components/Page'
import { Design } from '@valenced/discord/design'
import { ScrollView, View } from 'react-native'
import Slider from '../../../../shared/ui/slider'
import { DEFAULTS, saveSettings, useSettings } from '../lib/state'
import { dims, Frame } from './Kiryu'
import type { Settings } from '../lib/state'

/** Pressing a row steps through its choices. */
function Choice<K extends 'xPos' | 'yPos' | 'appearStyle'>({
	label,
	field,
	options,
	s,
}: {
	label: string
	field: K
	options: Array<[Settings[K], string]>
	s: Settings
}) {
	const { TableRow } = Design
	const index = Math.max(
		0,
		options.findIndex(([value]) => value === s[field]),
	)
	return (
		<TableRow
			label={label}
			subLabel={options[index][1]}
			arrow
			onPress={() =>
				saveSettings({
					[field]: options[(index + 1) % options.length][0],
				} as Partial<Settings>)
			}
		/>
	)
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`

export default function SettingsPage() {
	const { TableRowGroup, TableRow, TableSwitchRow } = Design
	const s = useSettings()

	return (
		<Page>
			<ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
				<TableRowGroup title="PREVIEW">
					<View
						style={{
							height: dims(s.size).height + 16,
							alignItems: 'center',
							justifyContent: 'center',
							opacity: s.opacity / 10,
						}}
					>
						<Frame frame={0} size={s.size} />
					</View>
				</TableRowGroup>

				<TableRowGroup title="STYLING">
					<Slider
						label="Opacity"
						value={s.opacity}
						min={1}
						max={10}
						step={1}
						format={v => String(v / 10)}
						onChange={opacity => saveSettings({ opacity })}
					/>
					<Slider
						label="Size"
						value={s.size}
						min={50}
						max={200}
						step={10}
						format={v => `${v}%`}
						onChange={size => saveSettings({ size })}
					/>
					<Choice
						label="Horizontal position"
						field="xPos"
						s={s}
						options={[
							['left', 'Left'],
							['center', 'Center'],
							['right', 'Right'],
						]}
					/>
					<Choice
						label="Vertical position"
						field="yPos"
						s={s}
						options={[
							['top', 'Top'],
							['middle', 'Middle'],
							['bottom', 'Bottom'],
						]}
					/>
				</TableRowGroup>

				<TableRowGroup title="APPEARANCE">
					<Choice
						label="Style"
						field="appearStyle"
						s={s}
						options={[
							['fly', 'Fly in'],
							['fade', 'Fade'],
							['always', 'Always visible'],
						]}
					/>
					<Slider
						label="Speed"
						value={s.appearSpeed}
						min={100}
						max={1500}
						step={100}
						format={seconds}
						onChange={appearSpeed => saveSettings({ appearSpeed })}
					/>
				</TableRowGroup>

				<TableRowGroup title="SWINGING">
					<TableSwitchRow
						label="Swing side to side"
						value={s.swingEnabled}
						onValueChange={(swingEnabled: boolean) =>
							saveSettings({ swingEnabled })
						}
					/>
					<Slider
						label="Swing speed"
						value={s.swingSpeed}
						min={100}
						max={1500}
						step={100}
						format={seconds}
						onChange={swingSpeed => saveSettings({ swingSpeed })}
					/>
				</TableRowGroup>

				<TableRowGroup title="BOUNCE">
					<TableSwitchRow
						label="Bounce when he moves"
						value={s.bounceEnabled}
						onValueChange={(bounceEnabled: boolean) =>
							saveSettings({ bounceEnabled })
						}
					/>
					<Slider
						label="Bounce speed"
						value={s.bounceSpeed}
						min={100}
						max={1500}
						step={100}
						format={seconds}
						onChange={bounceSpeed => saveSettings({ bounceSpeed })}
					/>
					<Slider
						label="Bounce size"
						value={Math.round(s.bounceMultiplier * 100)}
						min={90}
						max={200}
						step={5}
						format={v => `${v / 100}x`}
						onChange={v =>
							saveSettings({ bounceMultiplier: v / 100 })
						}
					/>
				</TableRowGroup>

				<TableRowGroup title="RESET">
					<TableRow
						label="Reset to defaults"
						variant="danger"
						onPress={() => saveSettings(DEFAULTS)}
					/>
				</TableRowGroup>
			</ScrollView>
		</Page>
	)
}
