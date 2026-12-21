import { callNativeMethod } from '@valenced/modules/native'
import { authorId, enabledIds, sourceLabels } from './group'
import type { Entry, Installed, Repo } from './group'

// These methods are missing from the public types, so the call is untyped.
const call = callNativeMethod as unknown as (
	name: string,
	args: unknown[],
) => Promise<unknown>

const unwrap = (value: unknown): unknown => {
	const parsed = typeof value === 'string' ? JSON.parse(value) : value
	if (parsed && typeof parsed === 'object' && 'error' in parsed)
		throw new Error(
			String(
				(parsed.error as { message?: string })?.message ??
					'native error',
			),
		)
	return parsed && typeof parsed === 'object' && 'result' in parsed
		? parsed.result
		: parsed
}

// The bridge answers with JSON text or an object, wrapped as { result } or { error }.
const list = <T>(value: unknown): T[] => {
	const parsed = typeof value === 'string' ? JSON.parse(value) : value
	if (parsed && typeof parsed === 'object' && 'error' in parsed)
		throw new Error(
			String(
				(parsed.error as { message?: string })?.message ??
					'native error',
			),
		)
	const result =
		parsed && typeof parsed === 'object' && 'result' in parsed
			? parsed.result
			: parsed
	if (!Array.isArray(result))
		throw new Error(
			`expected a list, got ${String(JSON.stringify(value)).slice(0, 80)}`,
		)
	return result
}

interface Listed extends Installed {
	manifest: Installed['manifest'] & { name: string; description?: string }
}

/** Every installed plugin with its group (the repo it was installed from, as its options sheet shows), icon and author's Discord ID. */
export async function loadPlugins(): Promise<Entry[]> {
	const [repos, installed, saved, slots] = await Promise.all([
		call('valenced.plugins.repos.list', []),
		call('valenced.plugins.list', []),
		call('valenced.plugins.states.read', []),
		call('valenced.plugins.states.getSlots', []).catch(() => null),
	])
	const enabled = enabledIds(
		unwrap(saved),
		(unwrap(slots) as { active?: string } | null)?.active,
	)
	const plugins = list<Listed>(installed)
	const labels = sourceLabels(list<Repo>(repos), plugins)
	return plugins.map(({ manifest, source }) => ({
		id: manifest.id,
		name: manifest.name,
		description: manifest.description ?? '',
		repo: labels.get(manifest.id) as string,
		icon: manifest.icon ?? undefined,
		discordId: authorId(manifest.author),
		repoUrl: source?.repo ?? undefined,
		enabled: enabled.has(manifest.id),
		deps: Object.keys(manifest.dependencies ?? {}),
	}))
}

/** Turns a plugin on or off; throws with Valenced's reason (e.g. a missing dependency). */
export async function setEnabled(id: string, on: boolean) {
	const res = (await call('valenced.plugins.setEnabled', [id, on, on])) as {
		code?: string
		problems?: { id: string; required: string }[]
	} | null
	if (res?.code)
		throw new Error(
			res.problems?.map(p => `${p.id} (${p.required})`).join(', ') ||
				res.code,
		)
}
