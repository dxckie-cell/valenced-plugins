export type Action = 'left' | 'right' | 'nod'

const FRAMES: Record<Action, number[]> = {
	left: [1, 2, 1, 0],
	right: [3, 4, 3, 0],
	nod: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
}

type Listener = (frame: number | 'bounce') => void
const listeners = new Set<Listener>()
let timer: ReturnType<typeof setInterval> | undefined

export function subscribe(listener: Listener) {
	listeners.add(listener)
	return () => void listeners.delete(listener)
}

/** Plays an animation on every mounted Kiryu: a bounce, then one frame per tick. */
export function sendAction(action: Action, ms = 50) {
	const frames = FRAMES[action]
	for (const l of listeners) l('bounce')

	let index = 0
	clearInterval(timer)
	timer = setInterval(() => {
		for (const l of listeners) l(frames[index])
		if (++index >= frames.length) clearInterval(timer)
	}, ms)
}

export const stopActions = () => clearInterval(timer)

/** True while a Kiryu is mounted. */
export const isShown = () => listeners.size > 0
