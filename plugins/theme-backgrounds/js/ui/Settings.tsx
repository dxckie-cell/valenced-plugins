import * as components from '@valenced/components'
import { Design } from '@valenced/discord/design'
import { useState } from 'react'
import {
	ActivityIndicator,
	Alert,
	Image,
	Modal,
	ScrollView,
	View,
} from 'react-native'
import { FieldGroup } from '../../../../shared/ui/fieldGroup'
import { dangerIcon, rowIcon } from '../../../../shared/ui/icon'
import { useBottomPadding } from '../../../../shared/ui/safeArea'
import Slider from '../../../../shared/ui/slider'
import { isAnimatedWebp } from '../lib/animated'
import { compressAndHost } from '../lib/compress'
import { isAnimated } from '../lib/crop'
import { currentBackgroundPath, writeBackground } from '../lib/native'
import { pickImage } from '../lib/pick'
import { settingsOf, urlOf } from '../lib/shuffle'
import {
	albumOf,
	DEFAULT_LOOK,
	newBackground,
	shufflePool,
} from '../lib/storage'
import Preview from './Preview'
import type { PluginApi } from '@valenced/plugins/types'
import type { Source } from '../lib/compress'
import type { Background, Storage } from '../lib/storage'

const percent = (n: number) => `${Math.round(n * 100)}%`

/** A small square of the image for the list. An animation uses its icon: decoding a big GIF for a thumbnail would be slow. */
function Thumb({ bg }: { bg: Background }) {
	const uri = isAnimated(bg)
		? undefined
		: `https://wsrv.nl/?url=${encodeURIComponent(bg.url)}&w=96&h=96&fit=cover&output=jpg&q=70`
	return uri ? (
		<Image
			source={{ uri }}
			style={{ width: 40, height: 40, borderRadius: 8 }}
		/>
	) : (
		rowIcon('ImageIcon', 'ic_image')
	)
}

interface EditorProps {
	saved: Background
	/** Names of the albums that exist. */
	albums: string[]
	/** Whether this image is the background Discord uses right now. */
	active: boolean
	onSave: (next: Background) => void
	onApply: (next: Background) => void
	onRemove: () => void
	onClear: () => void
}

function Editor({
	saved,
	albums,
	active,
	onSave,
	onApply,
	onRemove,
	onClear,
}: EditorProps) {
	const { TableRowGroup, TableRow, TableSwitchRow, TextInput, Text } =
		Design as any
	const [draft, setDraft] = useState(saved)
	const patch = (p: Partial<Background>) => setDraft(d => ({ ...d, ...p }))
	const changed = JSON.stringify(draft) !== JSON.stringify(saved)
	// Nothing to apply while the image is in use and no edit is waiting.
	const applied = active && !changed
	const looksDefault =
		draft.opacity === DEFAULT_LOOK.opacity &&
		draft.blur === DEFAULT_LOOK.blur &&
		draft.dimming === DEFAULT_LOOK.dimming

	return (
		<>
			<TableRowGroup title="Preview" hasIcons>
				<Preview value={draft} onPan={(x, y) => patch({ x, y })} />
				<TableRow
					label={applied ? 'In use' : 'Use as my background'}
					subLabel={
						applied
							? undefined
							: 'Discord needs a reload to show it.'
					}
					icon={rowIcon(
						'CheckmarkLargeIcon',
						'CircleCheckIcon',
						'ic_check',
					)}
					disabled={applied}
					onPress={() => onApply(draft)}
				/>
				{changed && (
					<TableRow
						label="Save without using"
						icon={rowIcon('FloppyDiskIcon', 'ic_save')}
						onPress={() => onSave(draft)}
					/>
				)}
				{active && (
					<TableRow
						label="Go back to my theme's background"
						icon={rowIcon('ArrowAngleLeftUpIcon', 'ic_undo')}
						onPress={onClear}
					/>
				)}
			</TableRowGroup>

			<TableRowGroup title="Adjust">
				{isAnimated(saved) && (
					<Text
						variant="body-xs/medium"
						color="text-muted"
						style={{ paddingHorizontal: 16, paddingTop: 12 }}
					>
						This is an animation. Zoom and position apply after a
						reload.
					</Text>
				)}
				<Slider
					label="Zoom"
					value={draft.zoom}
					min={1}
					max={4}
					step={0.05}
					format={v => `${v.toFixed(2)}x`}
					onChange={zoom => patch({ zoom })}
				/>
				<Slider
					label="Image opacity"
					value={draft.opacity}
					min={0}
					max={1}
					step={0.05}
					format={percent}
					onChange={opacity => patch({ opacity })}
				/>
				<Slider
					label="Dimming"
					value={draft.dimming}
					min={0}
					max={1}
					step={0.05}
					format={percent}
					onChange={dimming => patch({ dimming })}
				/>
				<Slider
					label="Blur"
					value={draft.blur}
					min={0}
					max={20}
					step={1}
					format={v => String(v)}
					onChange={blur => patch({ blur })}
				/>
			</TableRowGroup>

			<TableRowGroup hasIcons>
				<TableRow
					label="Reset opacity, dimming and blur"
					icon={rowIcon('RefreshIcon', 'ic_refresh')}
					disabled={looksDefault}
					onPress={() => patch(DEFAULT_LOOK)}
				/>
				<TableRow
					label="Reset position and zoom"
					icon={rowIcon('RefreshIcon', 'ic_refresh')}
					onPress={() => patch({ zoom: 1, x: 0.5, y: 0.5 })}
				/>
			</TableRowGroup>

			<TableRowGroup title="This image" hasIcons>
				<TextInput
					label="Name"
					placeholder="My background"
					value={draft.name}
					onChange={(name: string) => patch({ name })}
				/>
				<TextInput
					label="Album"
					placeholder="No album"
					value={draft.album ?? ''}
					onChange={(album: string) => patch({ album })}
				/>
				{albums
					.filter(a => a !== albumOf(draft))
					.map(a => (
						<TableRow
							key={a}
							label={`Move to ${a}`}
							icon={rowIcon('FolderIcon', 'ic_folder')}
							// Saved at once, like the shuffle choice.
							onPress={() => {
								patch({ album: a })
								onSave({ ...saved, album: a })
							}}
						/>
					))}
				<TableSwitchRow
					label="Include in shuffle"
					icon={rowIcon('ShuffleIcon', 'ic_shuffle')}
					value={draft.inShuffle !== false}
					// Saved at once, the shuffle choice does not wait for the other edits.
					onValueChange={(inShuffle: boolean) => {
						patch({ inShuffle })
						onSave({ ...saved, inShuffle })
					}}
				/>
				<TableRow
					label="Delete this image"
					variant="danger"
					icon={dangerIcon('TrashIcon', 'ic_trash_24px')}
					onPress={onRemove}
				/>
			</TableRowGroup>
		</>
	)
}

export default function Settings({
	api,
}: {
	api: PluginApi<{ jsonStorage: Storage }>
}) {
	const { Page } = components
	const {
		Stack,
		Text,
		Card,
		TableRowGroup,
		TableRow,
		TableSwitchRow,
		TextInput,
	} = Design as any
	const bottom = useBottomPadding()
	const stored = api.jsonStorage.use()
	const list: Background[] = stored?.backgrounds ?? []
	const shuffle = stored?.shuffle ?? false
	const shuffleAlbum = stored?.shuffleAlbum
	const albums = [...new Set(list.map(albumOf).filter(Boolean))]
	const [link, setLink] = useState('')
	// Shown in the middle of the screen while an upload or compression runs.
	const [busy, setBusy] = useState<
		{ text: string; fraction: number } | undefined
	>()
	const progress = (text: string, fraction: number) =>
		setBusy({ text, fraction })
	// Only one image is open at a time, so the screen stays short.
	const [open, setOpen] = useState<string | undefined>()
	// Read again after every change; Discord's own copy only updates on reload, so this is the saved one.
	const [path, setPath] = useState(currentBackgroundPath)

	const save = (next: Background[]) =>
		api.jsonStorage.set({ ...stored, backgrounds: next, shuffle })
	const fail = (e: unknown) =>
		Alert.alert(
			'Could not change the background',
			String((e as Error)?.message ?? e),
		)
	const isActive = (bg: Background) => path === urlOf(bg) || path === bg.url

	async function apply(next: Background) {
		try {
			await writeBackground(settingsOf(next))
			save(list.map(b => (b.id === next.id ? next : b)))
			setPath(currentBackgroundPath())
			api.plugin.requireReload()
		} catch (e) {
			fail(e)
		}
	}

	async function clear() {
		try {
			await writeBackground(null)
			setPath(currentBackgroundPath())
			api.plugin.requireReload()
		} catch (e) {
			fail(e)
		}
	}

	// Shuffle leaves a background that is not from the list alone, so turning an album on puts one of its images up.
	async function shuffleOnly(album: string, on: boolean) {
		const next = { ...stored, backgrounds: list, shuffle: on }
		next.shuffleAlbum = on ? album : undefined
		api.jsonStorage.set(next)
		const pool = shufflePool(list, album)
		if (!on || !pool.length || pool.some(isActive)) return
		try {
			await writeBackground(
				settingsOf(pool[Math.floor(Math.random() * pool.length)]!),
			)
			setPath(currentBackgroundPath())
			api.plugin.requireReload()
		} catch (e) {
			fail(e)
		}
	}

	const row = (bg: Background) => {
		const tags = [
			isActive(bg) && 'In use',
			bg.inShuffle !== false && 'Shuffle',
			isAnimated(bg) && 'Animated',
		]
		return (
			<TableRow
				key={bg.id}
				label={bg.name}
				subLabel={tags.filter(Boolean).join(' · ') || undefined}
				icon={<Thumb bg={bg} />}
				arrow
				onPress={() => setOpen(open === bg.id ? undefined : bg.id)}
			/>
		)
	}

	// The size is needed to crop, and it also proves the link is an image.
	const add = (url: string, file?: Source, shrunk = false): Promise<void> =>
		new Promise(done =>
			Image.getSize(
				url,
				async (w, h) => {
					setBusy(undefined)
					const bg = newBackground(url, w, h)
					// The link's ending can lie (a picker may name the file .jpg), so the file's own header decides.
					if (!isAnimated(bg) && (await isAnimatedWebp(url)))
						bg.animated = true
					save([...list, bg])
					setLink('')
					setOpen(bg.id)
					done()
				},
				async () => {
					// Too big for the host or not loadable: shrink it once with iLoveIMG and host the small copy.
					if (!shrunk) {
						progress('Image is too big, shrinking it', 0.02)
						try {
							return done(
								await add(
									await compressAndHost(
										file ?? url,
										progress,
									),
									undefined,
									true,
								),
							)
						} catch (e) {
							setBusy(undefined)
							Alert.alert(
								'Compressing failed',
								String((e as Error)?.message ?? e),
							)
							return done()
						}
					}
					setBusy(undefined)
					Alert.alert(
						'Not an image',
						'Could not load an image from that link.',
					)
					done()
				},
			),
		)

	const shuffled = list.filter(b => b.inShuffle !== false).length

	return (
		<Page>
			<Modal transparent visible={!!busy} animationType="fade">
				<View
					style={{
						flex: 1,
						backgroundColor: 'rgba(0,0,0,0.6)',
						alignItems: 'center',
						justifyContent: 'center',
					}}
				>
					<Card variant="secondary" border="none">
						<View
							style={{
								width: 260,
								padding: 20,
								alignItems: 'center',
								gap: 14,
							}}
						>
							<ActivityIndicator />
							<Text variant="body-md/semibold">{busy?.text}</Text>
							<View
								style={{
									width: '100%',
									height: 6,
									borderRadius: 3,
									backgroundColor: 'rgba(255,255,255,0.15)',
								}}
							>
								<View
									style={{
										width: `${Math.round((busy?.fraction ?? 0) * 100)}%`,
										height: 6,
										borderRadius: 3,
										backgroundColor: '#fff',
									}}
								/>
							</View>
						</View>
					</Card>
				</View>
			</Modal>
			<ScrollView contentContainerStyle={{ paddingBottom: bottom }}>
				<Stack spacing={24}>
					<Card variant="secondary" border="none">
						<Text
							color="text-muted"
							variant="body-sm/normal"
							style={{ padding: 16 }}
						>
							Put your own picture behind Discord. Your color
							theme stays as it is, only its background is
							replaced.
						</Text>
					</Card>

					<TableRowGroup
						title={`Your images (${list.length})`}
						hasIcons
					>
						{list.length === 0 && (
							<Text
								variant="body-sm/medium"
								color="text-muted"
								style={{ padding: 16 }}
							>
								No images yet. Add one below.
							</Text>
						)}
						{list.filter(bg => !albumOf(bg)).map(row)}
					</TableRowGroup>

					{albums.map(album => {
						const images = list.filter(b => albumOf(b) === album)
						return (
							<TableRowGroup
								key={album}
								title={`${album} (${images.length})`}
								hasIcons
							>
								<TableSwitchRow
									label="Shuffle this album"
									icon={rowIcon('ShuffleIcon', 'ic_shuffle')}
									value={shuffle && shuffleAlbum === album}
									onValueChange={(on: boolean) =>
										shuffleOnly(album, on)
									}
								/>
								{images.map(row)}
							</TableRowGroup>
						)
					})}

					{list.map(bg =>
						open === bg.id ? (
							<Editor
								key={bg.id}
								saved={bg}
								albums={albums}
								active={isActive(bg)}
								onSave={next =>
									save(
										list.map(b =>
											b.id === bg.id ? next : b,
										),
									)
								}
								onApply={apply}
								onClear={clear}
								onRemove={async () => {
									if (isActive(bg)) await clear()
									setOpen(undefined)
									save(list.filter(b => b.id !== bg.id))
								}}
							/>
						) : null,
					)}

					<FieldGroup title="Add an image" label="Image link">
						<TextInput
							placeholder="https://..."
							value={link}
							onChange={setLink}
						/>
					</FieldGroup>
					<TableRowGroup hasIcons>
						<TableRow
							label="Add from link"
							icon={rowIcon('LinkIcon', 'ic_link')}
							disabled={!/^https?:\/\//.test(link.trim())}
							onPress={() => add(link.trim())}
						/>
						<TableRow
							label="Upload from my device"
							icon={rowIcon('ImageIcon', 'ic_image')}
							onPress={async () => {
								const picked = await pickImage(progress)
								setBusy(undefined)
								if (picked) add(picked.url, picked.file)
							}}
						/>
					</TableRowGroup>

					{list.length > 1 && (
						<TableRowGroup title="Shuffle" hasIcons>
							<TableSwitchRow
								label="Shuffle on every start"
								subLabel={`Picks another image for the next start, from the ${shuffled} included. "Go back to my theme's background" stops it.`}
								icon={rowIcon('ShuffleIcon', 'ic_shuffle')}
								value={shuffle && !shuffleAlbum}
								onValueChange={(on: boolean) =>
									api.jsonStorage.set({
										...stored,
										backgrounds: list,
										shuffle: on,
										shuffleAlbum: undefined,
									})
								}
							/>
						</TableRowGroup>
					)}
				</Stack>
			</ScrollView>
		</Page>
	)
}
