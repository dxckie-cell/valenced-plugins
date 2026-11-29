import Page from '@valenced/components/Page'
import { Design } from '@valenced/discord/design'
import { useEffect, useState } from 'react'
import { ScrollView } from 'react-native'
import { pickImage } from './pick'
import { type NameplateOverride, getStatusLines } from './state'

import type { PluginSettingsComponent } from '@valenced/plugins/types'
import type { Settings } from './state'

export const SettingsComponent: PluginSettingsComponent<{ jsonStorage: Settings }> = ({
	api,
}) => {
	const storage = api.jsonStorage

	const [rows, setRows] = useState<NameplateOverride[]>(
		() => (storage.cache as Partial<Settings> | undefined)?.overrides ?? [],
	)

	// If the storage had not finished loading when this page opened.
	useEffect(() => {
		storage.get().then(value => setRows(value.overrides ?? []))
	}, [storage])

	const update = (next: NameplateOverride[]) => {
		setRows(next)
		storage.set({ overrides: next }, true)
	}

	const edit = (index: number, changes: Partial<NameplateOverride>) =>
		update(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)))

	return (
		<ScrollView keyboardShouldPersistTaps="handled">
			<Page>
				{rows.map((row, index) => (
					<Design.TableRowGroup key={index} title={`User ${index + 1}`}>
						<Design.TextInput
							label="User ID"
							placeholder="Enter target user ID"
							value={row.id}
							onChange={id => edit(index, { id })}
						/>
						<Design.TextInput
							label="Nameplate image URL"
							placeholder="Enter nameplate image URL"
							value={row.url}
							onChange={url => edit(index, { url })}
						/>
						<Design.TableRow
							label="Upload nameplate from my device"
							onPress={async () => {
								const url = await pickImage()
								if (url) edit(index, { url })
							}}
						/>
						<Design.TableRow
							label="Remove this user"
							variant="danger"
							onPress={() => update(rows.filter((_, i) => i !== index))}
						/>
					</Design.TableRowGroup>
				))}

				<Design.TableRowGroup>
					<Design.TableRow
						label="+ Add user"
						onPress={() => update([...rows, { id: '', url: '' }])}
					/>
				</Design.TableRowGroup>

				<Design.TableRowGroup title="Status">
					{getStatusLines().map((line, index) => (
						<Design.TableRow key={index} label={line} />
					))}
				</Design.TableRowGroup>
			</Page>
		</ScrollView>
	)
}
