import { Design } from '@valenced/discord/design'
import type { PluginApi } from '@valenced/plugins/types'
import { useState } from 'react'
import { Alert, Image, ScrollView, View } from 'react-native'
import { currentBackgroundPath, writeBackground } from '../lib/native'
import { isAnimated } from '../lib/crop'
import { isAnimatedWebp } from '../lib/animated'
import { pickImage } from '../lib/pick'
import { settingsOf, urlOf } from '../lib/shuffle'
import { type Background, DEFAULT_LOOK, newBackground, type Storage } from '../lib/storage'
import Preview from './Preview'
import Slider from './Slider'

const percent = (n: number) => `${Math.round(n * 100)}%`

interface EditorProps {
	saved: Background
	/** Whether this image is the background Discord uses right now. */
	active: boolean
	onSave: (next: Background) => void
	onApply: (next: Background) => void
	onRemove: () => void
	onClear: () => void
}

function Editor({ saved, active, onSave, onApply, onRemove, onClear }: EditorProps) {
	const { Button, TableRowGroup, TextInput, Text } = Design
	const [draft, setDraft] = useState(saved)
	const patch = (p: Partial<Background>) => setDraft(d => ({ ...d, ...p }))
	const changed = JSON.stringify(draft) !== JSON.stringify(saved)
	// Nothing to apply while the image is in use and no edit is waiting.
	const applied = active && !changed
	const inShuffle = draft.inShuffle !== false
	const looksDefault = draft.opacity === DEFAULT_LOOK.opacity && draft.blur === DEFAULT_LOOK.blur && draft.dimming === DEFAULT_LOOK.dimming

	return (
		<>
			<TableRowGroup title="PREVIEW">
				<Preview value={draft} onPan={(x, y) => patch({ x, y })} />
				<View style={{ padding: 16, gap: 8 }}>
					<Button variant="primary" text={applied ? 'In use' : 'Use as my background'} disabled={applied} onPress={() => onApply(draft)} />
					<Button variant="secondary" text="Save without using" disabled={!changed} onPress={() => onSave(draft)} />
					{active && <Button variant="secondary" text="Go back to my theme's background" onPress={onClear} />}
				</View>
			</TableRowGroup>

			<TableRowGroup title="ADJUST">
				{isAnimated(saved) && (
					<Text variant="text-xs/medium" color="text-muted" style={{ paddingHorizontal: 16, paddingTop: 12 }}>
						This is an animation. Zoom and position apply after a reload.
					</Text>
				)}
				<Slider label="Zoom" value={draft.zoom} min={1} max={4} step={0.05} format={v => `${v.toFixed(2)}x`} onChange={zoom => patch({ zoom })} />
				<Slider label="Image opacity" value={draft.opacity} min={0} max={1} step={0.05} format={percent} onChange={opacity => patch({ opacity })} />
				<Slider label="Dimming" value={draft.dimming} min={0} max={1} step={0.05} format={percent} onChange={dimming => patch({ dimming })} />
				<Slider label="Blur" value={draft.blur} min={0} max={20} step={1} format={v => String(v)} onChange={blur => patch({ blur })} />
				<View style={{ padding: 16, gap: 8 }}>
					<Button variant="secondary" text="Reset opacity, dimming and blur" disabled={looksDefault} onPress={() => patch(DEFAULT_LOOK)} />
					<Button variant="secondary" text="Reset position and zoom" onPress={() => patch({ zoom: 1, x: 0.5, y: 0.5 })} />
				</View>
			</TableRowGroup>

			<TableRowGroup title="THIS IMAGE">
				<TextInput label="Name" placeholder="My background" value={draft.name} onChange={(name: string) => patch({ name })} />
				<View style={{ padding: 16, gap: 8 }}>
					<Button
						variant={inShuffle ? 'primary' : 'secondary'}
						text={inShuffle ? 'In shuffle (tap to remove)' : 'Add to shuffle'}
						// Saved at once, the shuffle choice does not wait for the other edits.
						onPress={() => {
							patch({ inShuffle: !inShuffle })
							onSave({ ...saved, inShuffle: !inShuffle })
						}}
					/>
					<Button variant="destructive" text="Delete this image" onPress={onRemove} />
				</View>
				<Text variant="text-xs/medium" color="text-muted" style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
					Your color theme stays as it is. Only its background is replaced. Discord needs a reload to show the change.
				</Text>
			</TableRowGroup>
		</>
	)
}

export default function Settings({ api }: { api: PluginApi<{ jsonStorage: Storage }> }) {
	const { Button, TableRowGroup, TextInput, Text } = Design
	const stored = api.jsonStorage.use()
	const list: Background[] = stored?.backgrounds ?? []
	const shuffle = stored?.shuffle ?? false
	const [link, setLink] = useState('')
	// Only one image is open at a time, so the screen stays short.
	const [open, setOpen] = useState<string | undefined>()
	// Read again after every change; Discord's own copy only updates on reload, so this is the saved one.
	const [path, setPath] = useState(currentBackgroundPath)

	const save = (next: Background[]) => api.jsonStorage.set({ ...stored, backgrounds: next, shuffle })
	const fail = (e: unknown) => Alert.alert('Could not change the background', String((e as Error)?.message ?? e))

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

	// The size is needed to crop, and it also proves the link is an image.
	// A very large file can fail to load directly, so a shrunk copy from the crop service stands in for its size.
	// shortcut: the stored size is then the shrunk one, which crops the same since the service shrinks first anyway.
	const add = (url: string) => {
		const accept = async (w: number, h: number) => {
			const bg = newBackground(url, w, h)
			// The link's ending can lie (a picker may name the file .jpg), so the file's own header decides.
			if (!isAnimated(bg) && (await isAnimatedWebp(url))) bg.animated = true
			save([...list, bg])
			setLink('')
			setOpen(bg.id)
		}
		const failed = async () => {
			// Says what the host answers, so a bad link can be told from a file the phone cannot decode.
			const probe = async (link: string) => {
				try {
					const res = await fetch(link, { method: 'HEAD' })
					return `${res.status}, ${res.headers.get('content-type')}, ${res.headers.get('content-length')} bytes`
				} catch (e: any) {
					return `no answer (${e?.message ?? e})`
				}
			}
			const thumb = `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=1440&output=jpg&q=88`
			Alert.alert('Not an image', `Could not load an image from that link.\n\n${url}\nfile: ${await probe(url)}\ncopy: ${await probe(thumb)}`)
		}
		Image.getSize(url, accept, () =>
			Image.getSize(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=1440&output=jpg&q=88`, accept, failed),
		)
	}

	const shuffled = list.filter(b => b.inShuffle !== false).length

	return (
		<ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 32 }}>
			<TableRowGroup title="ADD AN IMAGE">
				<TextInput label="Image link" placeholder="https://..." value={link} onChange={setLink} />
				<View style={{ padding: 16, gap: 8 }}>
					<Button variant="primary" text="Add from link" disabled={!/^https?:\/\//.test(link.trim())} onPress={() => add(link.trim())} />
					<Button
						variant="secondary"
						text="Upload from my device"
						onPress={async () => {
							const url = await pickImage(stored?.postimagesKey)
							if (url) add(url)
						}}
					/>
				</View>
				<TextInput
					label="Postimages key (optional)"
					placeholder="Used when catbox.moe fails"
					value={stored?.postimagesKey ?? ''}
					onChange={(postimagesKey: string) => api.jsonStorage.set({ ...stored, backgrounds: list, postimagesKey: postimagesKey.trim() })}
				/>
			</TableRowGroup>

			{list.length > 1 && (
				<TableRowGroup title="SHUFFLE">
					<View style={{ padding: 16, gap: 8 }}>
						<Button
							variant={shuffle ? 'primary' : 'secondary'}
							text={shuffle ? 'Shuffle on every start: On' : 'Shuffle on every start: Off'}
							onPress={() => api.jsonStorage.set({ ...stored, backgrounds: list, shuffle: !shuffle })}
						/>
						<Text variant="text-xs/medium" color="text-muted">
							{`Each time Discord starts it picks another image for the next start, from the ${shuffled} marked "In shuffle". Use "Go back to my theme's background" to stop it.`}
						</Text>
					</View>
				</TableRowGroup>
			)}

			<TableRowGroup title={`YOUR IMAGES (${list.length})`}>
				{list.length === 0 && (
					<Text variant="text-sm/medium" color="text-muted" style={{ padding: 16 }}>
						No images yet. Add one above.
					</Text>
				)}
				{list.map(bg => {
					const active = path === urlOf(bg) || path === bg.url
					const tags = [active && 'In use', bg.inShuffle !== false && 'Shuffle'].filter(Boolean).join(' · ')
					return (
						<View key={bg.id} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
							<Button
								variant={open === bg.id ? 'primary' : 'secondary'}
								text={`${bg.name}${tags ? `  (${tags})` : ''}`}
								onPress={() => setOpen(open === bg.id ? undefined : bg.id)}
							/>
						</View>
					)
				})}
			</TableRowGroup>

			{list.map(bg =>
				open === bg.id ? (
					<Editor
						key={bg.id}
						saved={bg}
						active={path === urlOf(bg) || path === bg.url}
						onSave={next => save(list.map(b => (b.id === bg.id ? next : b)))}
						onApply={apply}
						onClear={clear}
						onRemove={async () => {
							if (path === urlOf(bg) || path === bg.url) await clear()
							setOpen(undefined)
							save(list.filter(b => b.id !== bg.id))
						}}
					/>
				) : null,
			)}
		</ScrollView>
	)
}
