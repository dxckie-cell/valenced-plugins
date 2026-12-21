import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { insteadSafe } from '../../../shared/patch'
import { refreshSelf } from './self'
import { getOverrideUrl } from './state'

type Cleanup = () => unknown

// Runs before other plugins' hooks on the same function (such as Nitro-Profiles' UserPFP),
// so an override here wins whichever plugin starts first.
const HIGHEST = 1000

const AVATAR_PATH = 'utils/AvatarUtils.tsx'

// Modules already patched, so one module reached two ways is only changed once.
const patchedModules = new WeakSet<object>()

// Patches the avatar functions on one module, and on its `default` export if it has one.
function patchModule(exports: any, cleanup: (...fns: Cleanup[]) => void) {
	let patched = false

	for (const target of [exports, exports?.default]) {
		if (!target || typeof target !== 'object' || patchedModules.has(target))
			continue
		patchedModules.add(target)

		try {
			if (typeof target.getUserAvatarSource === 'function') {
				cleanup(
					insteadSafe(
						target,
						'getUserAvatarSource',
						function (this: any, args: any[], original: any) {
							const result = Reflect.apply(original, this, args)
							const uri = getOverrideUrl(args[0]?.id)

							return uri
								? {
										...(typeof result === 'object'
											? result
											: {}),
										uri,
									}
								: result
						},
						{ priority: HIGHEST },
					),
				)
				patched = true
			}

			if (typeof target.getUserAvatarURL === 'function') {
				cleanup(
					insteadSafe(
						target,
						'getUserAvatarURL',
						function (this: any, args: any[], original: any) {
							return (
								getOverrideUrl(args[0]?.id) ??
								Reflect.apply(original, this, args)
							)
						},
						{ priority: HIGHEST },
					),
				)
				patched = true
			}
		} catch (e) {
			console.error('[override-user-avatars] could not patch', e)
			return
		}
	}

	if (patched) refreshSelf()
}

// The avatar helpers Discord uses for chat, member lists, DMs and calls. They are found
// by file path and by function name, because Discord keeps them in more than one place.
function patchAvatarHelpers(
	getByPath:
		| ((path: string, cb: (exports: any) => void) => () => void)
		| undefined,
	cleanup: (...fns: Cleanup[]) => void,
) {
	for (const name of ['getUserAvatarSource', 'getUserAvatarURL']) {
		cleanup(
			getModules(withProps<Record<string, any>>(name), exports =>
				patchModule(exports, cleanup),
			),
		)
	}

	try {
		if (!getByPath) throw new Error('path finder not available')
		cleanup(
			getByPath(AVATAR_PATH, exports => patchModule(exports, cleanup)),
		)
	} catch (e) {
		console.error('[override-user-avatars] path finder failed', e)
	}
}

export function applyPatches(
	getByPath: Parameters<typeof patchAvatarHelpers>[0],
	cleanup: (...fns: Cleanup[]) => void,
) {
	patchAvatarHelpers(getByPath, cleanup)
}
