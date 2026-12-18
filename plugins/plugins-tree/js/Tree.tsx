import * as components from '@valenced/components'
import TableRowAssetIcon from '@valenced/components/TableRowAssetIcon'
import { Design, FormSwitch } from '@valenced/discord/design'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Avatar from './Avatar'
import {
	BUILTIN,
	type Entry,
	type RepoOwner,
	filterEntries,
	groupByRepo,
	host,
	repoAvatar,
} from './group'
import { loadPlugins, setEnabled } from './native'
import { loadOwners } from './owners'
import { state } from './state'

// Plugins can be uninstalled from their options sheet, so the list is re-read while the page is open.
const REFRESH_MS = 3000
const SELF = 'dxckie.plugins-tree'

export default function Tree() {
	const { Page } = components
	const { Stack, Text, TextInput, TableRow, TableRowGroup } = Design
	const { pluginSettings } = state
	const [plugins, setPlugins] = useState<Entry[]>()
	const [owners, setOwners] = useState<Map<string, RepoOwner>>()
	const [failed, setFailed] = useState<string>()
	const [query, setQuery] = useState('')
	const [open, setOpen] = useState<Set<string>>(new Set())

	const refresh = useCallback(
		() =>
			loadPlugins().then(
				list => {
					setPlugins(list)
					setFailed(undefined)
				},
				e => setFailed(String(e?.message ?? e)),
			),
		[],
	)

	useEffect(() => {
		loadOwners().then(setOwners)
	}, [])

	useEffect(() => {
		refresh()
		const timer = setInterval(refresh, REFRESH_MS)
		return () => clearInterval(timer)
	}, [refresh])

	const loading = !plugins && !failed
	const tree = useMemo(() => groupByRepo(filterEntries(plugins ?? [], query)), [plugins, query])
	const repoCount = useMemo(() => new Set(plugins?.map(plugin => plugin.repo)).size, [plugins])

	if (!pluginSettings) return null
	const searching = query.trim() !== ''
	const { PluginIcon } = pluginSettings.components

	const toggle = (repo: string) =>
		setOpen(prev => {
			const next = new Set(prev)
			if (!next.delete(repo)) next.add(repo)
			return next
		})

	const toggleEnabled = (id: string, on: boolean) => {
		// Flip the switch at once; the refresh puts it back if Valenced refused.
		setPlugins(list => list?.map(p => (p.id === id ? { ...p, enabled: on } : p)))
		setEnabled(id, on).then(
			() => setFailed(undefined),
			e => setFailed(String(e?.message ?? e)),
		).finally(refresh)
	}

	// One at a time so Valenced can sort out dependencies; Plugins Tree itself is left alone.
	const toggleRepo = async (group: Entry[], on: boolean) => {
		const ids = group.filter(p => p.enabled !== on && p.id !== SELF).map(p => p.id)
		setPlugins(list => list?.map(p => (ids.includes(p.id) ? { ...p, enabled: on } : p)))
		const errors: string[] = []
		for (const id of ids)
			await setEnabled(id, on).catch(e => errors.push(`${id}: ${e?.message ?? e}`))
		setFailed(errors.length ? errors.slice(0, 3).join('\n') : undefined)
		refresh()
	}

	// It throws for a plugin that was just uninstalled; the refresh then drops its row.
	const openOptions = (id: string) => {
		try {
			pluginSettings.showPluginOptionsSheet(id)
		} catch {
			refresh()
		}
	}

	return (
		<Page>
			<ScrollView
				contentContainerStyle={{ paddingBottom: 48 }}
				keyboardShouldPersistTaps="handled"
			>
				<Stack spacing={16}>
					<TableRowGroup>
						<TextInput
							placeholder="Search plugins or repositories"
							value={query}
							onChange={setQuery}
							isClearable
							returnKeyType="search"
						/>
					</TableRowGroup>
					<View style={{ paddingHorizontal: 16 }}>
						<Text variant="text-sm/normal" color="text-muted">
							{loading
								? 'Loading…'
								: `${plugins?.length ?? 0} plugins from ${repoCount} sources`}
						</Text>
					</View>
					{failed && (
						<TableRowGroup>
							<TableRow label="Something went wrong" subLabel={failed} />
						</TableRowGroup>
					)}
					{!loading && !failed && tree.length === 0 && (
						<TableRowGroup>
							<TableRow label={searching ? 'No matches' : 'No plugins found'} />
						</TableRowGroup>
					)}
					{tree.map(([repo, group]) => {
						// Built-in plugins can't be turned off, so their header has no switch.
						const expanded = searching || open.has(repo)
						// Pictures wait for the owners list so a guess doesn't flash before the real one.
						const { discordId, githubUrl } = owners
							? repoAvatar(group, owners.get(host(group[0].repoUrl ?? '')))
							: {}
						return (
							<TableRowGroup key={repo}>
								<TableRow
									icon={
										<Avatar
											discordId={discordId}
											githubUrl={githubUrl}
											fallback={<TableRowAssetIcon name="PuzzlePieceIcon" />}
										/>
									}
									label={repo}
									subLabel={`${group.length} plugin${group.length === 1 ? '' : 's'} ${expanded ? '▾' : '▸'}`}
									trailing={
										repo === BUILTIN ? undefined : (
											<FormSwitch
												value={group.every(p => p.enabled || p.id === SELF)}
												onValueChange={on => toggleRepo(group, on)}
											/>
										)
									}
									onPress={() => toggle(repo)}
								/>
								{expanded &&
									group.map(plugin => (
										<TableRow
											key={plugin.id}
											icon={<PluginIcon icon={plugin.icon} />}
											label={plugin.name}
											subLabel={plugin.description}
											trailing={
												<FormSwitch
													value={plugin.enabled}
													onValueChange={on => toggleEnabled(plugin.id, on)}
												/>
											}
											onPress={() => openOptions(plugin.id)}
										/>
									))}
							</TableRowGroup>
						)
					})}
				</Stack>
			</ScrollView>
		</Page>
	)
}
