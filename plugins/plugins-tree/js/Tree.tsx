import * as components from '@valenced/components'
import { Design } from '@valenced/discord/design'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Avatar from './Avatar'
import { BUILTIN, type Entry, filterEntries, groupByRepo } from './group'
import { loadSources } from './native'
import { state } from './state'
import type { PluginApi } from '@valenced/plugins/types'

type Match = Parameters<PluginApi['pluginSettings']['claimPlugins']>[0]
type Sources = Awaited<ReturnType<typeof loadSources>>

/**
 * Valenced has no public list of installed plugins, but the Plugins page calls `match`
 * with each one. So a zero-height page collects them and `match` always says no.
 * shortcut: needs the Plugins page to run `match` on mount, upgrade if Valenced adds a real list.
 */
export default function Tree() {
	const { Page } = components
	const { Stack, Text, TextInput, TableRow, TableRowGroup } = Design
	const { pluginSettings } = state
	const found = useRef(new Map<string, Omit<Entry, 'repo'>>())
	const [sources, setSources] = useState<Sources>()
	const [failed, setFailed] = useState<string>()
	const [query, setQuery] = useState('')
	const [open, setOpen] = useState<Set<string>>(new Set())
	const [tick, rerender] = useState(0)

	// `match` runs during render, so the list is ready right after mount; the timer covers late runs.
	useEffect(() => {
		rerender(1)
		const timer = setTimeout(() => rerender(2), 500)
		loadSources().then(setSources, e => setFailed(String(e?.message ?? e)))
		return () => clearTimeout(timer)
	}, [])

	const collect = useCallback<Match>(({ id, name, description }) => {
		found.current.set(id, { id, name, description })
		return false
	}, [])

	const loading = !sources && !failed
	// biome-ignore lint/correctness/useExhaustiveDependencies: `tick` is the signal that `found` changed
	const entries = useMemo(
		() =>
			loading
				? []
				: [...found.current.values()].map(plugin => ({
						...plugin,
						repo: sources?.labels.get(plugin.id) ?? BUILTIN,
					})),
		[loading, sources, tick],
	)
	const tree = useMemo(() => groupByRepo(filterEntries(entries, query)), [entries, query])
	const repoCount = useMemo(() => new Set(entries.map(e => e.repo)).size, [entries])

	if (!pluginSettings) return null
	const { PluginsPage, showPluginOptionsSheet } = pluginSettings
	const searching = query.trim() !== ''

	const toggle = (repo: string) =>
		setOpen(prev => {
			const next = new Set(prev)
			if (!next.delete(repo)) next.add(repo)
			return next
		})

	return (
		<Page>
			<View style={{ height: 0, overflow: 'hidden' }}>
				<PluginsPage match={collect} />
			</View>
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
							{loading ? 'Loading…' : `${entries.length} plugins from ${repoCount} sources`}
						</Text>
					</View>
					{failed && (
						<TableRowGroup>
							<TableRow
								label="Couldn't read repositories"
								subLabel={`${failed} (plugins are listed under Built-in)`}
							/>
						</TableRowGroup>
					)}
					{!loading && tree.length === 0 && (
						<TableRowGroup>
							<TableRow label={searching ? 'No matches' : 'No plugins found'} />
						</TableRowGroup>
					)}
					{tree.map(([repo, plugins]) => {
						const expanded = searching || open.has(repo)
						return (
							<TableRowGroup key={repo}>
								<TableRow
									label={`${expanded ? '▾' : '▸'}  ${repo}`}
									subLabel={`${plugins.length} plugin${plugins.length === 1 ? '' : 's'}`}
									onPress={() => toggle(repo)}
								/>
								{expanded &&
									plugins.map(plugin => (
										<TableRow
											key={plugin.id}
											icon={
												<Avatar
													discordId={sources?.authors.get(plugin.id)}
													icon={sources?.icons.get(plugin.id)}
												/>
											}
											label={plugin.name}
											subLabel={plugin.description}
											arrow
											onPress={() => showPluginOptionsSheet(plugin.id)}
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
