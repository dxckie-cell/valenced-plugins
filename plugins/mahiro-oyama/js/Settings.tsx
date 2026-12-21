import * as components from '@valenced/components'
import { Design } from '@valenced/discord/design'
import * as React from 'react'
import * as ReactNative from 'react-native'
import { reportError } from '../../../shared/report'
import { rowIcon } from '../../../shared/ui/icon'
import { useBottomPadding } from '../../../shared/ui/safeArea'
import Slider from '../../../shared/ui/slider'
import { callNative, DEFAULTS, SIZE_AND_SPEED } from './native'
import type { MahiroSettings } from './native'

/** A slider that sends the value once the thumb rests, so the pet doesn't resize on every pixel of a drag. */
function DelayedSlider({
	label,
	value,
	min,
	max,
	format,
	onDone,
}: {
	label: string
	value: number
	min: number
	max: number
	format: (v: number) => string
	onDone: (v: number) => void
}) {
	const [shown, setShown] = React.useState(value)
	const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
		undefined,
	)
	React.useEffect(() => setShown(value), [value])
	return (
		<Slider
			label={label}
			value={shown}
			min={min}
			max={max}
			step={1}
			format={format}
			onChange={v => {
				setShown(v)
				if (timer.current) clearTimeout(timer.current)
				timer.current = setTimeout(() => onDone(v), 250)
			}}
		/>
	)
}

export default function Settings() {
	// Read per render, never at module scope: the design components may not be loaded yet.
	const { Page } = components
	const { ScrollView } = ReactNative
	const { Stack, Text, Card, TableRowGroup, TableRow, TableSwitchRow } =
		Design as any
	const bottom = useBottomPadding()
	const [s, setS] = React.useState<MahiroSettings>(DEFAULTS)

	React.useEffect(() => {
		callNative('getSettings')
			.then(
				(state: MahiroSettings) =>
					state && setS({ ...DEFAULTS, ...state }),
			)
			.catch(error => reportError('[Mahiro] getSettings failed:', error))
	}, [])

	const update = (patch: Partial<MahiroSettings>) => {
		setS(prev => ({ ...prev, ...patch }))
		callNative('setSettings', [patch]).catch(error =>
			reportError('[Mahiro] setSettings failed:', error),
		)
	}

	const resetSizeAndSpeed = () => update(SIZE_AND_SPEED)

	return (
		<Page>
			<ScrollView contentContainerStyle={{ paddingBottom: bottom }}>
				<Stack spacing={24}>
					<Card variant="secondary" border="none">
						<Text
							color="text-muted"
							variant="body-sm/normal"
							style={{ padding: 16 }}
						>
							Mahiro walks, dashes, sits and climbs the screen
							edges and ceiling on top of Discord. Tap her to make
							her jump, drag to carry her, flick to throw her. She
							only lives on this phone.
						</Text>
					</Card>

					<TableRowGroup hasIcons>
						<TableSwitchRow
							label="Show Mahiro"
							icon={rowIcon('ReactionIcon', 'StarIcon')}
							value={s.show}
							onValueChange={(show: boolean) => update({ show })}
						/>
						<TableRow
							label="Call Mahiro over"
							subLabel={
								s.show
									? 'Drops her in from the middle of the screen.'
									: 'Turn on Show Mahiro first.'
							}
							icon={rowIcon('RefreshIcon', 'ic_refresh')}
							disabled={!s.show}
							onPress={() =>
								callNative('recenter').catch(error =>
									reportError(
										'[Mahiro] recenter failed:',
										error,
									),
								)
							}
						/>
						<TableSwitchRow
							label="Haptics"
							subLabel="A small tap when you touch her."
							value={s.haptics}
							onValueChange={(haptics: boolean) =>
								update({ haptics })
							}
						/>
					</TableRowGroup>

					<TableRowGroup title="Pet">
						<DelayedSlider
							label="How many Mahiros"
							value={s.count}
							min={1}
							max={10}
							format={String}
							onDone={count => update({ count })}
						/>
						<DelayedSlider
							label="Size"
							value={s.sizeDp}
							min={40}
							max={200}
							format={v => `${v} dp`}
							onDone={sizeDp => update({ sizeDp })}
						/>
						<DelayedSlider
							label="Speed"
							value={s.speed}
							min={25}
							max={300}
							format={v => `${v}%`}
							onDone={speed => update({ speed })}
						/>
					</TableRowGroup>

					<TableRowGroup hasIcons>
						<TableRow
							label="Reset size and speed"
							subLabel="Back to 96 dp and 100%."
							icon={rowIcon('RefreshIcon', 'ic_refresh')}
							onPress={resetSizeAndSpeed}
						/>
					</TableRowGroup>
				</Stack>
			</ScrollView>
		</Page>
	)
}
