import * as components from '@valenced/components'
import TableRowAssetIcon from '@valenced/components/TableRowAssetIcon'
import { Design, FormSwitch } from '@valenced/discord/design'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, ScrollView, View } from 'react-native'
import Avatar from './Avatar'
import {
	BUILTIN,
	filterEntries,
	filterStatus,
	groupByRepo,
	host,
	NEXT_STATUS,
	repoAvatar,
} from './group'
import { loadPlugins, setEnabled } from './native'
import { loadOwners } from './owners'
import { state } from './state'
import type { Entry, RepoOwner, Status } from './group'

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
	const [status, setStatus] = useState<Status>('all')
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
	const tree = useMemo(
		() =>
			groupByRepo(
				filterStatus(filterEntries(plugins ?? [], query), status),
			),
		[plugins, query, status],
	)
	const onCount = useMemo(
		() => plugins?.filter(p => p.enabled).length ?? 0,
		[plugins],
	)
	const repoCount = useMemo(
		() => new Set(plugins?.map(plugin => plugin.repo)).size,
		[plugins],
	)

	if (!pluginSettings) return null
	const searching = query.trim() !== ''
	// Everything the master switch covers: built-ins can't be turned off, and this page stays on.
	const switchable = (plugins ?? []).filter(
		p => p.repo !== BUILTIN && p.id !== SELF,
	)
	const allOpen = tree.length > 0 && tree.every(([repo]) => open.has(repo))
	const { PluginIcon } = pluginSettings.components

	const toggle = (repo: string) =>
		setOpen(prev => {
			const next = new Set(prev)
			if (!next.delete(repo)) next.add(repo)
			return next
		})

	// Installed plugins that `id` needs and that are off, dependencies first.
	const offDeps = (id: string, seen = new Set<string>()): Entry[] => {
		seen.add(id)
		const out: Entry[] = []
		for (const dep of plugins?.find(p => p.id === id)?.deps ?? []) {
			const entry = plugins?.find(p => p.id === dep)
			if (!entry || seen.has(dep)) continue
			out.push(...offDeps(dep, seen))
			if (!entry.enabled) out.push(entry)
		}
		return out
	}

	const toggleEnabled = (id: string, on: boolean) => {
		const deps = on ? offDeps(id) : []
		if (deps.length) {
			const name = plugins?.find(p => p.id === id)?.name ?? id
			return Alert.alert(
				'Turn on dependencies too?',
				`${name} needs ${deps.map(d => d.name).join(', ')}, which ${deps.length > 1 ? 'are' : 'is'} off.`,
				[
					{ text: 'Cancel', style: 'cancel' },
					{
						text: 'Turn on all',
						onPress: () =>
							toggleGroup(
								[
									...deps,
									...(plugins ?? []).filter(p => p.id === id),
								],
								true,
							),
					},
				],
			)
		}
		// Flip the switch at once; the refresh puts it back if Valenced refused.
		setPlugins(list =>
			list?.map(p => (p.id === id ? { ...p, enabled: on } : p)),
		)
		setEnabled(id, on)
			.then(
				() => setFailed(undefined),
				e => setFailed(String(e?.message ?? e)),
			)
			.finally(refresh)
	}

	// Turning many plugins off asks first. `from` says which ones, for the question.
	const askGroup = (from: string, group: Entry[], on: boolean) => {
		const count = group.filter(
			p => p.enabled !== on && p.id !== SELF,
		).length
		if (on || count < 2) return toggleGroup(group, on)
		Alert.alert(
			`Turn off ${count} plugins?`,
			`This disables every plugin ${from}.`,
			[
				{ text: 'Cancel', style: 'cancel' },
				{
					text: 'Turn off',
					style: 'destructive',
					onPress: () => toggleGroup(group, on),
				},
			],
		)
	}

	// One at a time so Valenced can sort out dependencies; Plugins Tree itself is left alone.
	const toggleGroup = async (group: Entry[], on: boolean) => {
		// Turning on goes dependencies first.
		const ordered = on
			? group.flatMap(p => [...offDeps(p.id), p])
			: group
		const ids = [
			...new Set(
				ordered
					.filter(p => p.enabled !== on && p.id !== SELF)
					.map(p => p.id),
			),
		]
		setPlugins(list =>
			list?.map(p => (ids.includes(p.id) ? { ...p, enabled: on } : p)),
		)
		const errors: string[] = []
		for (const id of ids)
			await setEnabled(id, on).catch(e =>
				errors.push(`${id}: ${e?.message ?? e}`),
			)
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
						<Text variant="body-sm/normal" color="text-muted">
							{loading
								? 'Loading…'
								: `${plugins?.length ?? 0} plugins · ${onCount} on · ${repoCount} sources`}
						</Text>
					</View>
					<TableRowGroup>
						{switchable.length > 0 && (
							<TableRow
								label="All plugins"
								subLabel="Turn every plugin on or off"
								trailing={
									<FormSwitch
										value={switchable.every(p => p.enabled)}
										onValueChange={on =>
											askGroup(
												'except Plugins Tree',
												switchable,
												on,
											)
										}
									/>
								}
							/>
						)}
						<TableRow
							label="Show"
							subLabel={
								{
									all: 'All plugins',
									on: 'Only plugins that are on',
									off: 'Only plugins that are off',
								}[status]
							}
							onPress={() => setStatus(NEXT_STATUS[status])}
							arrow
						/>
						<TableRow
							label={allOpen ? 'Collapse all' : 'Expand all'}
							onPress={() =>
								setOpen(
									allOpen
										? new Set()
										: new Set(tree.map(([repo]) => repo)),
								)
							}
							arrow
						/>
					</TableRowGroup>
					{failed && (
						<TableRowGroup>
							<TableRow
								label="Something went wrong"
								subLabel={failed}
							/>
						</TableRowGroup>
					)}
					{!loading && !failed && tree.length === 0 && (
						<TableRowGroup>
							<TableRow
								label={
									searching || status !== 'all'
										? 'No matches'
										: 'No plugins found'
								}
							/>
						</TableRowGroup>
					)}
					{tree.map(([repo, group]) => {
						// Built-in plugins can't be turned off, so their header has no switch.
						const expanded = searching || open.has(repo)
						// Pictures wait for the owners list so a guess doesn't flash before the real one.
						const { discordId, githubUrl } = owners
							? repoAvatar(
									group,
									owners.get(host(group[0].repoUrl ?? '')),
								)
							: {}
						return (
							<TableRowGroup key={repo}>
								<TableRow
									icon={
										<Avatar
											discordId={discordId}
											githubUrl={githubUrl}
											fallback={
												<TableRowAssetIcon name="PuzzlePieceIcon" />
											}
										/>
									}
									label={repo}
									subLabel={`${repo === BUILTIN ? `${group.length} built in` : `${group.filter(p => p.enabled).length} of ${group.length} on`} ${expanded ? '▾' : '▸'}`}
									trailing={
										repo === BUILTIN ? undefined : (
											<FormSwitch
												value={group.every(
													p =>
														p.enabled ||
														p.id === SELF,
												)}
												onValueChange={on =>
													askGroup(
														`from ${repo}`,
														group,
														on,
													)
												}
											/>
										)
									}
									onPress={() => toggle(repo)}
								/>
								{expanded &&
									group.map(plugin => (
										<TableRow
											key={plugin.id}
											icon={
												<PluginIcon
													icon={plugin.icon}
												/>
											}
											label={plugin.name}
											subLabel={plugin.description}
											trailing={
												repo === BUILTIN ? undefined : (
													<FormSwitch
														value={plugin.enabled}
														onValueChange={on =>
															toggleEnabled(
																plugin.id,
																on,
															)
														}
													/>
												)
											}
											onPress={() =>
												openOptions(plugin.id)
											}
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
