import { ActionSheetActionCreators } from '@valenced/discord/actions'
import { Tokens } from '@valenced/discord/common/tokens'
import { Design } from '@valenced/discord/design'
import { lookupModule } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { callNativeMethod } from '@valenced/modules/native'
import { useRef, useSyncExternalStore } from 'react'
import { View } from 'react-native'

const lowest = 0.25
const highest = 2
const inset = 26
const stops = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

const place = (rate: number) =>
	rate <= 1
		? ((rate - lowest) / (1 - lowest)) * 0.5
		: 0.5 + ((rate - 1) / (highest - 1)) * 0.5

const nearest = (at: number) =>
	stops.reduce((best, stop) =>
		Math.abs(place(stop) - at) < Math.abs(place(best) - at) ? stop : best,
	)

export const label = (value: number) => `${+value.toFixed(2)}x`

export let fallback = 1

let rate = 1
let open = false
const subs = new Set<() => void>()
const ping = () => {
	for (const sub of subs) sub()
}
const listen = (sub: () => void) => {
	subs.add(sub)
	return () => {
		subs.delete(sub)
	}
}

const call = callNativeMethod as (name: string, args: unknown[]) => Promise<any>

const push = (value: number) => {
	call('dxckie.playback-speed-plus.rate', [value]).catch(() => {})
}

export function setFallback(value: number) {
	fallback = stops.includes(value) ? value : 1
	if (!open) speed.set(fallback)
}

export const speed = {
	get: () => rate,
	set(value: number) {
		rate = value
		push(value)
		ping()
	},
	enter() {
		open = true
		speed.set(fallback)
	},
	leave() {
		open = false
		speed.set(fallback)
	},
}

export const useRate = () => useSyncExternalStore(listen, () => rate)
export const useOpen = () => useSyncExternalStore(listen, () => open)

export function Picker({
	value,
	onChange,
}: {
	value: number
	onChange: (value: number) => void
}) {
	const { Text, useToken } = Design as any
	const { colors } = (Tokens as any).default ?? Tokens
	// The theme's own accent, so the slider matches its switches and buttons.
	const fill = useToken(colors.CONTROL_PRIMARY_BACKGROUND_DEFAULT)
	const rail = useToken(colors.SLIDER_TRACK_BACKGROUND)
	const [{ Gesture, GestureDetector }] = lookupModule(
		withProps<any>('Gesture', 'GestureDetector'),
	)
	const box = useRef(0)
	const last = useRef(value)
	last.current = value
	const change = useRef(onChange)
	change.current = onChange
	const move = (x: number) => {
		const next = nearest((x - inset) / (box.current - inset * 2))
		if (next === last.current) return
		last.current = next
		change.current(next)
		const [buzz] = lookupModule(withProps<any>('triggerHapticFeedback'))
		buzz?.triggerHapticFeedback(buzz.HapticFeedbackTypes.IMPACT_LIGHT)
	}
	const hold = useRef(
		Gesture.Pan()
			.runOnJS(true)
			.minDistance(0)
			.onBegin((event: any) => move(event.x))
			.onUpdate((event: any) => move(event.x)),
	).current

	return (
		<View>
			<Text
				variant="heading-lg/semibold"
				color="text-strong"
				style={{ textAlign: 'center' }}
			>
				{label(value)}
			</Text>
			<GestureDetector gesture={hold}>
				<View
					style={{ height: 40, justifyContent: 'center' }}
					collapsable={false}
					pointerEvents="box-only"
					onLayout={event => {
						box.current = event.nativeEvent.layout.width
					}}
				>
					<View
						pointerEvents="none"
						style={{ marginHorizontal: inset - 10 }}
					>
						{/* Drawn here: Discord's own Slider stopped honouring its range on 358.15. */}
						<View
							style={{
								height: 4,
								borderRadius: 2,
								backgroundColor: rail,
							}}
						/>
						<View
							style={{
								position: 'absolute',
								height: 4,
								borderRadius: 2,
								width: `${place(value) * 100}%`,
								backgroundColor: fill,
							}}
						/>
						<View
							style={{
								position: 'absolute',
								top: -8,
								left: `${place(value) * 100}%`,
								marginLeft: -10,
								width: 20,
								height: 20,
								borderRadius: 10,
								backgroundColor: '#ffffff',
							}}
						/>
					</View>
				</View>
			</GestureDetector>
			<View
				style={{
					flexDirection: 'row',
					justifyContent: 'space-between',
					marginHorizontal: -14,
				}}
			>
				{[label(lowest), '1x', label(highest)].map(text => (
					<Text
						key={text}
						variant="body-sm/medium"
						color="text-muted"
						style={{ width: 60, textAlign: 'center' }}
					>
						{text}
					</Text>
				))}
			</View>
		</View>
	)
}

function SpeedSheet() {
	const { ActionSheet, ActionSheetCloseButton, BottomSheetTitleHeader } =
		Design as any
	const value = useRate()

	return (
		<ActionSheet
			header={
				<BottomSheetTitleHeader
					title="Speed"
					trailing={
						<ActionSheetCloseButton
							onPress={() =>
								ActionSheetActionCreators.hideActionSheet(
									'dxckiespeed',
								)
							}
						/>
					}
				/>
			}
		>
			<View style={{ paddingHorizontal: 16, paddingBottom: 24 }}>
				<Picker value={value} onChange={speed.set} />
			</View>
		</ActionSheet>
	)
}

export const openSheet = () =>
	ActionSheetActionCreators.openLazy(
		Promise.resolve({ default: SpeedSheet }) as any,
		'dxckiespeed',
		{} as any,
	)
