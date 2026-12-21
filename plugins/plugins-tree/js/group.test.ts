// Run with: bun plugins/plugins-tree/js/group.test.ts
import assert from 'node:assert/strict'
import {
	authorId,
	enabledIds,
	filterEntries,
	filterStatus,
	groupByRepo,
	placeBefore,
	repoAvatar,
	sourceLabels,
} from './group'

const e = (id: string, name: string, repo: string) => ({
	id,
	name,
	description: '',
	repo,
	enabled: true,
})

const tree = groupByRepo([
	e('3', 'Zed', 'palm'),
	e('1', 'beta', 'Valenced'),
	e('2', 'Alpha', 'Valenced'),
	e('4', 'Mid', 'dxckie-cell'),
])

assert.deepEqual(
	tree.map(([repo, list]) => [repo, list.map(p => p.name)]),
	[
		['dxckie-cell', ['Mid']],
		['palm', ['Zed']],
		['Valenced', ['Alpha', 'beta']],
	],
)
assert.deepEqual(groupByRepo([]), [])

const shown = (query: string) =>
	filterEntries(
		tree.flatMap(([, list]) => list),
		query,
	).map(p => p.id)
assert.deepEqual(shown('  '), ['4', '3', '2', '1'])
assert.deepEqual(shown('ALPHA'), ['2'])
assert.deepEqual(shown('valenced'), ['2', '1'])
assert.deepEqual(shown('nothing'), [])

const labels = sourceLabels(
	[
		{ url: 'https://a.example/', name: 'Valenced Plugins' },
		{ url: 'https://b.example', name: 'Valenced Plugins' },
		{ url: 'https://c.example', name: 'Solo' },
		{ url: 'https://d.example', name: null },
		{ url: 'https://e.example/index.json', name: 'Indexed' },
	],
	[
		{ manifest: { id: 'a' }, source: { repo: 'https://a.example/' } },
		{ manifest: { id: 'b' }, source: { repo: 'https://b.example' } },
		{ manifest: { id: 'c' }, source: { repo: 'https://c.example' } },
		{ manifest: { id: 'd' }, source: { repo: 'https://d.example' } },
		{ manifest: { id: 'e' }, source: { repo: 'https://gone.example/x/' } },
		{ manifest: { id: 'f' }, source: { repo: null } },
		{ manifest: { id: 'g' } },
		{ manifest: { id: 'h' }, source: { repo: 'https://e.example/' } },
		{ internal: true, manifest: { id: 'i' }, source: null },
	],
)
assert.deepEqual(Object.fromEntries(labels), {
	a: 'Valenced Plugins (a.example)',
	b: 'Valenced Plugins (b.example)',
	c: 'Solo',
	d: 'd.example',
	e: 'gone.example/x',
	f: 'Sideloaded',
	g: 'Sideloaded',
	h: 'Indexed',
	i: 'Built-in',
})
assert.equal(
	authorId(
		'dxckie <772390964471791630> (https://github.com/dxckie-cell "GitHub")',
	),
	'772390964471791630',
)
assert.equal(authorId('Valenced'), undefined)
assert.equal(authorId(), undefined)
const by = (discordId?: string, repoUrl?: string) => ({
	id: '',
	name: '',
	description: '',
	repo: '',
	discordId,
	repoUrl,
	enabled: true,
})
assert.deepEqual(
	repoAvatar([by('1', 'https://github.com/dxckie-cell/x'), by('1'), by('2')]),
	{
		discordId: '1',
		githubUrl: 'https://github.com/dxckie-cell.png?size=64',
	},
)
assert.deepEqual(repoAvatar([by('1', 'https://rosie.github.io/p/'), by('2')]), {
	discordId: undefined,
	githubUrl: 'https://github.com/rosie.png?size=64',
})
assert.deepEqual(repoAvatar([by(undefined, 'https://plugins.example.com/')]), {
	discordId: undefined,
	githubUrl: undefined,
})
assert.deepEqual(repoAvatar([]), { discordId: undefined, githubUrl: undefined })
assert.deepEqual(
	repoAvatar([by('1', 'https://plugins.example.com/'), by('1')], {
		discord: '9',
		source: 'https://github.com/Accentaro/Valenced-Plugins',
	}),
	{ discordId: '9', githubUrl: 'https://github.com/Accentaro.png?size=64' },
)
assert.deepEqual(placeBefore(['v', 'p', 't', 'x'], 'k', 't'), [
	'v',
	'p',
	'k',
	't',
	'x',
])
assert.deepEqual(placeBefore(['v', 'p', 'x'], 'k', 't'), ['v', 'p', 'k', 'x'])
assert.deepEqual(placeBefore([], 'k', 't'), ['k'])
const on = (...ids: string[]) =>
	Object.fromEntries(ids.map(id => [id, { enabled: true }]))
assert.deepEqual(
	[...enabledIds({ states: { ...on('a'), b: { enabled: false } } })],
	['a'],
)
assert.deepEqual([...enabledIds({ s1: on('a'), s2: on('b') }, 's2')], ['b'])
assert.deepEqual([...enabledIds({ states: on('c') }, 'missing')], ['c'])
assert.deepEqual([...enabledIds(null)], [])
const st = (id: string, enabled: boolean) => ({
	id,
	name: id,
	description: '',
	repo: '',
	enabled,
})
const mixed = [st('a', true), st('b', false)]
assert.deepEqual(
	filterStatus(mixed, 'all').map(p => p.id),
	['a', 'b'],
)
assert.deepEqual(
	filterStatus(mixed, 'on').map(p => p.id),
	['a'],
)
assert.deepEqual(
	filterStatus(mixed, 'off').map(p => p.id),
	['b'],
)
console.log('group.test passed')
