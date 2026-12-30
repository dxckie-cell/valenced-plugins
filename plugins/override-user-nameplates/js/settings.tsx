import Page from '@valenced/components/Page'
import { useEffect, useState } from 'react'
import { ScrollView } from 'react-native'
import {
	EntryCard,
	EntryList,
	IdField,
	ImageField,
	summaryOf,
	Thumb,
} from '../../../shared/ui/overrides'
import { pickImage } from './pick'
import { Preview } from './preview'
import type { PluginSettingsComponent } from '@valenced/plugins/types'
import type { NameplateOverride, Settings } from './state'

export const SettingsComponent: PluginSettingsComponent<{
	jsonStorage: Settings
}> = ({ api }) => {
	const storage = api.jsonStorage

	const [rows, setRows] = useState<NameplateOverride[]>(
		() => (storage.cache as Partial<Settings> | undefined)?.overrides ?? [],
	)
	// Entries added on this page start open.
	const [added, setAdded] = useState(0)

	// If the storage had not finished loading when this page opened.
	useEffect(() => {
		storage.get().then(value => setRows(value.overrides ?? []))
	}, [storage])

	const update = (next: NameplateOverride[]) => {
		setRows(next)
		storage.set({ overrides: next }, true)
	}

	const edit = (index: number, changes: Partial<NameplateOverride>) =>
		update(
			rows.map((row, i) => (i === index ? { ...row, ...changes } : row)),
		)

	return (
		<ScrollView keyboardShouldPersistTaps="handled">
			<Page>
				<EntryList
					intro="Replace the nameplate behind a user in lists. Only you see these."
					empty="No users yet. Add one below, or use the menu on a user's profile."
					addLabel="+ Add user"
					count={rows.length}
					onAdd={() => {
						setAdded(rows.length + 1)
						update([...rows, { id: '', url: '' }])
					}}
				>
					{rows.map((row, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: entries have no other identity
						<EntryCard
							key={index}
							title={`User ${index + 1}`}
							summary={summaryOf(
								'user',
								row.id,
								row.url.trim() ? 1 : 0,
								1,
							)}
							thumb={<Thumb url={row.url.trim()} shape="wide" />}
							startOpen={index + 1 === added}
							removeLabel="Remove this user"
							onRemove={() =>
								update(rows.filter((_, i) => i !== index))
							}
						>
							<IdField
								kind="user"
								value={row.id}
								onChange={id => edit(index, { id })}
							/>
							<ImageField
								label="Nameplate image"
								value={row.url}
								shape="wide"
								pool={row.urlPool ?? []}
								onChange={(url, urlPool) =>
									edit(index, { url, ...(urlPool && { urlPool }) })
								}
								pick={pickImage}
								preview={url => <Preview url={url} />}
							/>
						</EntryCard>
					))}
				</EntryList>
			</Page>
		</ScrollView>
	)
}
