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
} from '../../../../shared/ui/overrides'
import { pickImage } from '../lib/pick'
import { refresh } from '../patches/appearance'
import type { PluginSettingsComponent } from '@valenced/plugins/types'
import type { ServerOverride, Storage } from '../lib/storage'

export const SettingsComponent: PluginSettingsComponent<{
	jsonStorage: Storage
}> = ({ api }) => {
	const storage = api.jsonStorage

	const [rows, setRows] = useState<ServerOverride[]>(
		() => (storage.cache as Partial<Storage> | undefined)?.overrides ?? [],
	)
	// Entries added on this page start open.
	const [added, setAdded] = useState(0)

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
		update(
			rows.map((row, i) => (i === index ? { ...row, ...changes } : row)),
		)

	return (
		<ScrollView keyboardShouldPersistTaps="handled">
			<Page>
				<EntryList
					intro="Replace a server's icon and banner for you. Only you see these."
					empty="No servers yet. Add one below, or long-press a server in the server bar."
					addLabel="+ Add server"
					count={rows.length}
					onAdd={() => {
						setAdded(rows.length + 1)
						update([...rows, { id: '', icon: '', banner: '' }])
					}}
				>
					{rows.map((row, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: entries have no other identity
						<EntryCard
							key={index}
							title={`Server ${index + 1}`}
							summary={summaryOf(
								'server',
								row.id,
								(row.icon.trim() ? 1 : 0) +
									(row.banner.trim() ? 1 : 0),
								2,
							)}
							thumb={
								<Thumb url={row.icon.trim()} shape="square" />
							}
							startOpen={index + 1 === added}
							removeLabel="Remove this server"
							onRemove={() =>
								update(rows.filter((_, i) => i !== index))
							}
						>
							<IdField
								kind="server"
								value={row.id}
								onChange={id => edit(index, { id })}
							/>
							<ImageField
								label="Icon image"
								value={row.icon}
								shape="square"
								pool={row.iconPool ?? []}
								onChange={(icon, iconPool) =>
									edit(index, { icon, ...(iconPool && { iconPool }) })
								}
								pick={pickImage}
							/>
							<ImageField
								label="Banner image"
								value={row.banner}
								shape="wide"
								pool={row.bannerPool ?? []}
								onChange={(banner, bannerPool) =>
									edit(index, { banner, ...(bannerPool && { bannerPool }) })
								}
								pick={pickImage}
							/>
						</EntryCard>
					))}
				</EntryList>
			</Page>
		</ScrollView>
	)
}
