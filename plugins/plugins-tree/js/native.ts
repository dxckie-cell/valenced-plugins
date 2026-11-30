import { callNativeMethod } from '@valenced/modules/native'
import { type Installed, type Repo, authorId, sourceLabels } from './group'

// These methods are missing from the public types, so the call is untyped.
const call = callNativeMethod as unknown as (
	name: string,
	args: unknown[],
) => Promise<unknown>

// The bridge answers with JSON text or an object, wrapped as { result } or { error }.
const list = <T>(value: unknown): T[] => {
	const parsed = typeof value === 'string' ? JSON.parse(value) : value
	if (parsed && typeof parsed === 'object' && 'error' in parsed)
		throw new Error(String((parsed.error as { message?: string })?.message ?? 'native error'))
	const result =
		parsed && typeof parsed === 'object' && 'result' in parsed ? parsed.result : parsed
	if (!Array.isArray(result))
		throw new Error(`expected a list, got ${String(JSON.stringify(value)).slice(0, 80)}`)
	return result
}

/** Each plugin's group (the repo it was installed from, as its options sheet shows), manifest icon and author's Discord ID. */
export async function loadSources() {
	const [repos, installed] = await Promise.all([
		call('valenced.plugins.repos.list', []),
		call('valenced.plugins.list', []),
	])
	const plugins = list<Installed>(installed)
	return {
		labels: sourceLabels(list<Repo>(repos), plugins),
		icons: new Map(plugins.map(({ manifest }) => [manifest.id, manifest.icon ?? undefined])),
		authors: new Map(plugins.map(({ manifest }) => [manifest.id, authorId(manifest.author)])),
	}
}
