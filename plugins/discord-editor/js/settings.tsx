import Page from '@valenced/components/Page'
import { Design } from '@valenced/discord/design'
import { useEffect, useState } from 'react'
import {
	Alert,
	Image,
	ScrollView,
	Text,
	TouchableOpacity,
	View,
} from 'react-native'
import { pickImage } from '../../../shared/pickImage'
import { ImageField } from '../../../shared/ui/overrides'
import { DEFAULT_SETTINGS, HEX, PREVIEW_DEFAULTS } from './state'
import type { PluginSettingsComponent } from '@valenced/plugins/types'
import type { Settings } from './state'

const SWATCHES = [
	'#5865F2',
	'#1ABC9C',
	'#E67E22',
	'#3498DB',
	'#00E5FF',
	'#F1C40F',
	'#EB459E',
	'#ED4245',
	'#57F287',
	'#FFFFFF',
]

const good = (value: string, fallback: string) =>
	HEX.test(value.trim()) ? value.trim() : fallback

function ColorField({
	label,
	value,
	fallback,
	onChange,
}: {
	label: string
	value: string
	fallback: string
	onChange: (value: string) => void
}) {
	const invalid = value.trim() !== '' && !HEX.test(value.trim())

	return (
		<View>
			<Design.TextInput
				label={label}
				placeholder={fallback}
				value={value}
				onChange={onChange}
				status={invalid ? 'error' : 'default'}
				description={
					invalid ? 'Invalid hex color, e.g. #5865F2' : undefined
				}
			/>
			<View
				style={{
					flexDirection: 'row',
					flexWrap: 'wrap',
					gap: 8,
					padding: 12,
				}}
			>
				{SWATCHES.map(color => (
					<TouchableOpacity
						key={color}
						onPress={() => onChange(color)}
						style={{
							width: 24,
							height: 24,
							borderRadius: 12,
							backgroundColor: color,
							borderWidth:
								value.toLowerCase() === color.toLowerCase()
									? 2
									: 0,
							borderColor: '#FFFFFF',
						}}
					/>
				))}
			</View>
		</View>
	)
}

function Preview({ values }: { values: Settings }) {
	const name = values.name.trim() || PREVIEW_DEFAULTS.name
	const nameColor = good(values.nameColor, PREVIEW_DEFAULTS.nameColor)
	const badgeBg = good(values.badgeBgColor, PREVIEW_DEFAULTS.badgeBgColor)
	const badgeFg = good(values.badgeTextColor, PREVIEW_DEFAULTS.badgeTextColor)
	const badgeText = values.badgeText.trim() || PREVIEW_DEFAULTS.badgeText

	const shown = (url: string) =>
		/^https?:\/\/\S+$/i.test(url.trim()) ? url.trim() : undefined
	const banner = shown(values.banner)
	const avatar = shown(values.avatar)

	return (
		<View
			style={{
				borderRadius: 12,
				backgroundColor: '#2B2D31',
				overflow: 'hidden',
			}}
		>
			{banner ? (
				<Image
					source={{ uri: banner }}
					style={{ height: 80 }}
					resizeMode="cover"
				/>
			) : (
				<View style={{ height: 40, backgroundColor: '#1E1F22' }} />
			)}
			<View
				style={{
					flexDirection: 'row',
					alignItems: 'center',
					gap: 10,
					padding: 14,
				}}
			>
				<View
					style={{
						width: 44,
						height: 44,
						borderRadius: 22,
						backgroundColor: '#1E1F22',
						overflow: 'hidden',
					}}
				>
					{avatar ? (
						<Image
							source={{ uri: avatar }}
							style={{ width: 44, height: 44 }}
						/>
					) : null}
				</View>
				<View
					style={{
						flexDirection: 'row',
						alignItems: 'center',
						gap: 6,
						flexShrink: 1,
					}}
				>
					<Text
						style={{
							color: nameColor,
							fontWeight: '700',
							fontSize: 16,
						}}
					>
						{name}
					</Text>
					<View
						style={{
							flexDirection: 'row',
							alignItems: 'center',
							gap: 3,
							paddingHorizontal: 5,
							borderRadius: 4,
							backgroundColor: badgeBg,
						}}
					>
						{values.verified && (
							<Text style={{ color: '#FFFFFF', fontSize: 11 }}>
								✓
							</Text>
						)}
						<Text
							style={{
								color: badgeFg,
								fontSize: 11,
								fontWeight: '700',
							}}
						>
							{badgeText}
						</Text>
					</View>
				</View>
			</View>
		</View>
	)
}

export const SettingsComponent: PluginSettingsComponent<{
	jsonStorage: Settings
}> = ({ api }) => {
	const storage = api.jsonStorage

	const [values, setValues] = useState<Settings>(() => ({
		...DEFAULT_SETTINGS,
		...(storage.cache as Partial<Settings> | undefined),
	}))

	// If the storage had not finished loading when this page opened.
	useEffect(() => {
		storage
			.get()
			.then(value => setValues({ ...DEFAULT_SETTINGS, ...value }))
	}, [storage])

	const change =
		<K extends keyof Settings>(key: K) =>
		(value: Settings[K]) => {
			const next = { ...values, [key]: value }
			setValues(next)
			storage.set(next, true)
		}

	return (
		<ScrollView keyboardShouldPersistTaps="handled">
			<Page>
				<Design.TableRowGroup title="Live preview">
					<Preview values={values} />
				</Design.TableRowGroup>

				<Design.TableRowGroup title="Profile">
					<Design.TextInput
						label="Name"
						placeholder="Discord"
						value={values.name}
						onChange={change('name')}
					/>
				</Design.TableRowGroup>

				<Design.TableRowGroup title="Avatar">
					<ImageField
						label="Avatar image"
						value={values.avatar}
						shape="circle"
						onChange={change('avatar')}
						pick={pickImage}
					/>
				</Design.TableRowGroup>

				<Design.TableRowGroup title="Banner">
					<ImageField
						label="Banner image"
						value={values.banner}
						shape="wide"
						onChange={change('banner')}
						pick={pickImage}
					/>
				</Design.TableRowGroup>

				<Design.TableRowGroup title="Role / name color">
					<ColorField
						label="Name color"
						value={values.nameColor}
						fallback={PREVIEW_DEFAULTS.nameColor}
						onChange={change('nameColor')}
					/>
				</Design.TableRowGroup>

				<Design.TableRowGroup title="Bot badge">
					<Design.TextInput
						label="Badge text"
						placeholder={PREVIEW_DEFAULTS.badgeText}
						value={values.badgeText}
						onChange={change('badgeText')}
					/>
					<ColorField
						label="Badge background color"
						value={values.badgeBgColor}
						fallback={PREVIEW_DEFAULTS.badgeBgColor}
						onChange={change('badgeBgColor')}
					/>
					<ColorField
						label="Badge text color"
						value={values.badgeTextColor}
						fallback={PREVIEW_DEFAULTS.badgeTextColor}
						onChange={change('badgeTextColor')}
					/>
					<Design.TableSwitchRow
						label="Verified checkmark"
						value={values.verified}
						onValueChange={change('verified')}
					/>
				</Design.TableRowGroup>

				<Design.TableRowGroup>
					<Design.TableRow
						label="Reset everything"
						variant="danger"
						onPress={() =>
							Alert.alert(
								'Reset everything?',
								'This clears every field on this page.',
								[
									{ text: 'Cancel', style: 'cancel' },
									{
										text: 'Reset',
										style: 'destructive',
										onPress: () => {
											setValues(DEFAULT_SETTINGS)
											storage.set(DEFAULT_SETTINGS, true)
										},
									},
								],
							)
						}
					/>
				</Design.TableRowGroup>

				<Design.TableRowGroup title="Notes">
					<Design.TableRow label="Leave a field empty to keep Discord's default. The verified checkmark is always white." />
				</Design.TableRowGroup>
			</Page>
		</ScrollView>
	)
}
