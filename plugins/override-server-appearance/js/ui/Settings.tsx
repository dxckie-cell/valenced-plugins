import Page from '@valenced/components/Page'
import { Design } from '@valenced/discord/design'
import type { PluginSettingsComponent } from '@valenced/plugins/types'
import { useEffect, useState } from 'react'
import { ScrollView } from 'react-native'
import { pickImage } from '../lib/pick'
import type { ServerOverride, Storage } from '../lib/storage'
import { refresh } from '../patches/appearance'

export const SettingsComponent: PluginSettingsComponent<{ jsonStorage: Storage }> = ({ api }) => {
	const storage = api.jsonStorage

	const [rows, setRows] = useState<ServerOverride[]>(
		() => (storage.cache as Partial<Storage> | undefined)?.overrides ?? [],
	)

	// If the storage had not finished loading when this page opened.
	useEffect(() => {
		storage.get().then(value => setRows(value.overrides ?? []))
	}, [storage])

	const update = (next: ServerOverride[]) => {
		setRows(next)
		storage.set({ overrides: next }, true)
		refresh()
	}

	const edit = (index: number, changes: Partial<ServerOverride>) =>
		update(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)))

	const upload = (index: number, key: 'icon' | 'banner') => async () => {
		const url = await pickImage()
		if (url) edit(index, { [key]: url })
	}

	return (
		<ScrollView keyboardShouldPersistTaps="handled">
			<Page>
				{rows.map((row, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: entries have no other identity
					<Design.TableRowGroup key={index} title={`Server ${index + 1}`}>
						<Design.TextInput
							label="Server ID"
							placeholder="Enter target server ID"
							value={row.id}
							onChange={id => edit(index, { id })}
						/>
						<Design.TextInput
							label="Icon image URL"
							placeholder="Enter icon image URL"
							value={row.icon}
							onChange={icon => edit(index, { icon })}
						/>
						<Design.TableRow label="Upload icon from my device" onPress={upload(index, 'icon')} />
						<Design.TextInput
							label="Banner image URL"
							placeholder="Enter banner image URL"
							value={row.banner}
							onChange={banner => edit(index, { banner })}
						/>
						<Design.TableRow label="Upload banner from my device" onPress={upload(index, 'banner')} />
						<Design.TableRow
							label="Remove this server"
							variant="danger"
							onPress={() => update(rows.filter((_, i) => i !== index))}
						/>
					</Design.TableRowGroup>
				))}

				<Design.TableRowGroup>
					<Design.TableRow
						label="+ Add server"
						onPress={() => update([...rows, { id: '', icon: '', banner: '' }])}
					/>
				</Design.TableRowGroup>
			</Page>
		</ScrollView>
	)
}
