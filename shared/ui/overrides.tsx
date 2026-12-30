import { Design } from '@valenced/discord/design'
import { Stores } from '@valenced/discord/flux'
import { useState } from 'react'
import { Alert, Image, Text, View } from 'react-native'
import { FieldRow } from './fieldGroup'
import type { ReactNode } from 'react'

/**
 * Parts for the "override" settings pages: a list of cards, one per user or server. Each card shows what
 * the entry is (the resolved name and a thumbnail) and folds away when you are done with it.
 * Call from inside a component's render: the Design components are read here.
 */

const MUTED = '#9a9aa2'
const ACCENT = '#5865F2'
const isId = (value: string) => /^\d{17,20}$/.test(value.trim())
const isUrl = (value: string) => /^https?:\/\/\S+$/i.test(value.trim())

type Shape = 'circle' | 'square' | 'wide'
const THUMB: Record<Shape, { width: number; height: number; radius: number }> =
	{
		circle: { width: 56, height: 56, radius: 28 },
		square: { width: 56, height: 56, radius: 14 },
		wide: { width: 150, height: 56, radius: 8 },
	}

/** A small preview of an image link. Says so when the link does not load, instead of showing nothing. */
export function Thumb({ url, shape }: { url: string; shape: Shape }) {
	const [failed, setFailed] = useState<string>()
	const { width, height, radius } = THUMB[shape]
	const bad = !url || failed === url
	return (
		<View
			style={{
				width,
				height,
				borderRadius: radius,
				overflow: 'hidden',
				backgroundColor: '#80808033',
				alignItems: 'center',
				justifyContent: 'center',
			}}
		>
			{bad ? (
				<Text
					style={{
						color: MUTED,
						fontSize: 11,
						textAlign: 'center',
						paddingHorizontal: 4,
					}}
				>
					{url ? "Can't load" : 'None'}
				</Text>
			) : (
				<Image
					source={{ uri: url }}
					style={{ width, height }}
					resizeMode="cover"
					onError={() => setFailed(url)}
				/>
			)}
		</View>
	)
}

/** The name behind a user or server ID, or undefined when Discord does not know it (yet). */
function nameOf(kind: 'user' | 'server', id: string): string | undefined {
	if (!isId(id)) return undefined
	try {
		if (kind === 'user') {
			const user = (Stores as any).UserStore?.getUser?.(id.trim())
			return user ? (user.globalName ?? user.username) : undefined
		}
		return (Stores as any).GuildStore?.getGuild?.(id.trim())?.name
	} catch {
		return undefined
	}
}

/** What a collapsed card says under its title. */
export function summaryOf(
	kind: 'user' | 'server',
	id: string,
	set: number,
	total: number,
): string {
	if (!id.trim()) return 'Enter an ID to start'
	if (!isId(id)) return "That doesn't look like an ID"
	const name = nameOf(kind, id)
	const state =
		set === 0
			? 'nothing set yet'
			: set === total
				? 'all set'
				: `${set} of ${total} set`
	return `${name ? `${name} · ` : ''}${state}`
}

/** The ID field: marks a wrong ID and shows who or what the ID belongs to, so a wrong paste is easy to spot. */
export function IdField({
	kind,
	value,
	onChange,
}: {
	kind: 'user' | 'server'
	value: string
	onChange: (id: string) => void
}) {
	const noun = kind === 'user' ? 'user' : 'server'
	const wrong = value.trim() !== '' && !isId(value)
	const name = nameOf(kind, value)
	const hint = wrong
		? 'An ID is 17 to 20 digits. Turn on Developer Mode, then long-press the profile or server and copy its ID.'
		: name
			? `This is ${name}.`
			: value.trim()
				? "Discord doesn't know this one yet. It still works once it shows up."
				: kind === 'user'
					? 'Use the menu on a profile, or paste an ID here.'
					: 'Long-press a server in the server bar, or paste an ID here.'
	return (
		<FieldRow
			label={`${kind === 'user' ? 'User' : 'Server'} ID`}
			description={
				<Text
					style={{ color: wrong ? '#ED4245' : MUTED, fontSize: 12 }}
				>
					{hint}
				</Text>
			}
		>
			<Design.TextInput
				placeholder={`Paste the ${noun} ID`}
				value={value}
				onChange={onChange}
				status={wrong ? 'error' : 'default'}
			/>
		</FieldRow>
	)
}

/** One image: a preview, the link, and upload and clear buttons. */
export function ImageField({
	label,
	value,
	shape,
	pool,
	onChange,
	pick,
	preview,
}: {
	label: string
	value: string
	shape: Shape
	/** Links shuffle picks from at each start. Pages without shuffle leave it out. */
	pool?: string[]
	/** `pool` is passed only when the shuffle list changes too. */
	onChange: (url: string, pool?: string[]) => void
	pick: (
		onProgress?: (fraction: number) => void,
	) => Promise<string | undefined>
	/** Replaces the thumbnail, for images that need a bigger or more realistic preview. */
	preview?: (url: string) => ReactNode
}) {
	const url = value.trim()
	const wrong = url !== '' && !isUrl(url)
	const [busy, setBusy] = useState(false)
	const [progress, setProgress] = useState<number | undefined>()
	const upload = async () => {
		setBusy(true)
		try {
			const picked = await pick(setProgress)
			if (picked) onChange(picked)
		} finally {
			setBusy(false)
			setProgress(undefined)
		}
	}
	const percent =
		progress === undefined ? undefined : Math.round(progress * 100)
	return (
		<FieldRow
			label={label}
			description={
				wrong ? (
					<Text style={{ color: '#ED4245', fontSize: 12 }}>
						The link has to start with http:// or https://
					</Text>
				) : undefined
			}
		>
			<View
				style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}
			>
				{url && preview ? null : (
					<Thumb url={wrong ? '' : url} shape={shape} />
				)}
				<View style={{ flex: 1 }}>
					<Design.TextInput
						placeholder="https://… image link"
						value={value}
						onChange={onChange}
						status={wrong ? 'error' : 'default'}
					/>
				</View>
			</View>
			{url && preview && !wrong ? preview(url) : null}
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Design.Button
					text={
						busy
							? percent === undefined
								? 'Uploading…'
								: `Uploading… ${percent}%`
							: url
								? 'Replace from device'
								: 'Upload from device'
					}
					size="sm"
					variant="secondary"
					disabled={busy}
					onPress={upload}
				/>
				{url ? (
					<Design.Button
						text="Clear"
						size="sm"
						variant="secondary"
						// Empties the shuffle list too, or the next start would fill the field again.
						onPress={() => onChange('', [])}
					/>
				) : null}
				{pool && url && !wrong && !pool.includes(url) ? (
					<Design.Button
						text="Add to shuffle"
						size="sm"
						variant="secondary"
						onPress={() => onChange(value, [...pool, url])}
					/>
				) : null}
			</View>
			{pool?.length ? (
				<View style={{ gap: 8 }}>
					<Text style={{ color: MUTED, fontSize: 12 }}>
						{pool.length < 2
							? 'Shuffle: add one more image to start shuffling.'
							: `Shuffle: one of these ${pool.length} is picked each time Discord starts.`}
					</Text>
					{pool.map(link => (
						<View
							key={link}
							style={{
								flexDirection: 'row',
								justifyContent: 'space-between',
								alignItems: 'center',
							}}
						>
							<Thumb url={link} shape={shape} />
							<Design.Button
								text="Remove"
								size="sm"
								variant="secondary"
								onPress={() =>
									onChange(
										value,
										pool.filter(other => other !== link),
									)
								}
							/>
						</View>
					))}
				</View>
			) : null}
			{busy ? (
				<View
					style={{
						height: 6,
						borderRadius: 3,
						backgroundColor: '#4F545C',
						overflow: 'hidden',
					}}
				>
					<View
						style={{
							height: 6,
							borderRadius: 3,
							backgroundColor: '#5865F2',
							width: `${percent ?? 0}%`,
						}}
					/>
				</View>
			) : null}
		</FieldRow>
	)
}

/** A foldable card. Starts open when it is new. Removing asks first, because an entry holds links that are tedious to find again. */
export function EntryCard({
	title,
	summary,
	thumb,
	startOpen,
	removeLabel,
	onRemove,
	children,
}: {
	title: string
	summary: string
	thumb?: ReactNode
	startOpen: boolean
	removeLabel: string
	onRemove: () => void
	children: ReactNode
}) {
	const [open, setOpen] = useState(startOpen)
	const { TableRowGroup, TableRow } = Design as any
	const confirmRemove = () =>
		Alert.alert(
			removeLabel,
			'This deletes the entry and its image links.',
			[
				{ text: 'Cancel', style: 'cancel' },
				{ text: 'Remove', style: 'destructive', onPress: onRemove },
			],
		)
	return (
		<TableRowGroup>
			<TableRow
				label={title}
				subLabel={
					<View
						style={{
							flexDirection: 'row',
							alignItems: 'center',
							gap: 10,
							marginTop: 6,
						}}
					>
						{thumb}
						<Text
							style={{
								color: MUTED,
								fontSize: 13,
								flexShrink: 1,
							}}
						>
							{summary}
						</Text>
					</View>
				}
				trailing={
					<Text style={{ color: ACCENT, fontSize: 13 }}>
						{open ? 'Done' : 'Edit'}
					</Text>
				}
				onPress={() => setOpen(!open)}
			/>
			{open ? children : null}
			{open ? (
				<TableRow
					label={removeLabel}
					variant="danger"
					onPress={confirmRemove}
				/>
			) : null}
		</TableRowGroup>
	)
}

/** The page body: a hint, the cards, an empty state, and the add button. */
export function EntryList({
	intro,
	empty,
	addLabel,
	onAdd,
	count,
	children,
}: {
	intro: string
	empty: string
	addLabel: string
	onAdd: () => void
	count: number
	children: ReactNode
}) {
	const { TableRowGroup, TableRow } = Design as any
	return (
		<>
			<Text
				style={{
					color: MUTED,
					fontSize: 13,
					paddingHorizontal: 16,
					paddingBottom: 8,
				}}
			>
				{intro}
			</Text>
			{count === 0 ? (
				<Text
					style={{
						color: MUTED,
						fontSize: 14,
						textAlign: 'center',
						padding: 24,
					}}
				>
					{empty}
				</Text>
			) : (
				children
			)}
			<TableRowGroup>
				<TableRow label={addLabel} onPress={onAdd} />
			</TableRowGroup>
		</>
	)
}
