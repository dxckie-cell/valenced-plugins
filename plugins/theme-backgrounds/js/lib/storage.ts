export interface Background {
	id: string
	name: string
	/** Link to the image. Uploads from the phone become catbox.moe links. */
	url: string
	/** Size of the original image in pixels. */
	width: number
	height: number
	/** 1 fills the screen with the image, 3 shows a third of it. */
	zoom: number
	/** Centre of the visible part, 0 to 1 across the image. */
	x: number
	y: number
	opacity: number
	blur: number
	dimming: number
	/** Set when the image is added: an animated image keeps its own link, since no server crops an animation. */
	animated?: boolean
	/** Taken by shuffle. Images saved before this option existed count as included. */
	inShuffle?: boolean
	/** Name of the album it is in. Images with the same name form the album. */
	album?: string
}

export interface Storage {
	backgrounds: Background[]
	/** Pick another saved image each time the app starts. */
	shuffle?: boolean
	/** Shuffle takes only from this album. */
	shuffleAlbum?: string
}

export const albumOf = (bg: Background) => bg.album?.trim() ?? ''

/** The images shuffle may take: the included ones, of one album if one is named. */
export const shufflePool = (list: Background[], album?: string) =>
	list.filter(b => b.inShuffle !== false && (!album || albumOf(b) === album))

export const DEFAULTS: Storage = { backgrounds: [], shuffle: false }

/** The look a new image starts with, and what Reset goes back to. */
export const DEFAULT_LOOK = { opacity: 1, blur: 0, dimming: 0.7 }

export const newBackground = (
	url: string,
	width: number,
	height: number,
): Background => ({
	id: Date.now().toString(36),
	name: 'My background',
	url,
	width,
	height,
	zoom: 1,
	x: 0.5,
	y: 0.5,
	...DEFAULT_LOOK,
})
