/// <reference types="@valenced/themes-api" />

import { clearServerHeader } from '../../../shared/clear-header'
import { setReporter } from '../../../shared/report'
import { lazyColors } from '../../../shared/theme-kit'
import type { Look, Palette, Tone } from '../../../shared/theme-kit'

// Port of ChaseIngebritson's YoRHa BetterDiscord theme. Its two colours are beige #c8c2aa and olive-brown #4d493e,
// used the NieR: Automata way: beige on brown in dark, brown on beige in light. Layout and animation do not carry over.
const beige = '#c8c2aa'
const brown = '#4d493e'

// Discord's greys become khaki browns: near-black olive for the dark bases, parchment for Light.
const tone: Tone = {
	greys: [
		['#000000', '#0f0e0b'],
		['#2f2e2b', '#26241d'],
		['#35332f', '#2f2c24'],
		['#3c3a36', '#3a372e'],
		['#45433f', '#4d493e'],
		['#5d5b57', '#6a6554'],
		['#85837f', '#8a846f'],
		['#9a9894', '#a29c86'],
		['#aeaca8', '#b4af99'],
		['#c7c6c4', '#c8c2aa'],
		['#f0eff0', '#e2ddc9'],
		['#f3f3f4', '#e9e5d3'],
		['#fbfbfb', '#f2efe2'],
		['#ffffff', '#ffffff'],
	],
	// Red and green are the accent too, so errors, badges, voice and online states all match.
	hues: {
		red: beige,
		orange: '#cdb98a',
		yellow: '#e0d8b0',
		green: beige,
		teal: '#b9b296',
		blue: '#b9b296',
		blurple: '#b9b296',
		purple: '#b9b296',
		pink: '#b9b296',
	},
}

const night: Palette = {
	rail: '#26241d',
	floor: '#2f2c24',
	panel: '#2a2720',
	page: '#35322a',
	card: '#3d3a30',
	popup: '#47433a',
	input: '#27241d',
	control: brown,
	pressed: '#5a564a',

	heading: '#ece8d6',
	strong: '#e2ddc9',
	text: '#d6d0b8',
	subtle: '#b4af99',
	muted: '#8f8a76',
	faint: '#69644f',

	divider: '#c8c2aa1a',
	border: '#c8c2aa33',
	borderStrong: '#c8c2aa59',

	accent: beige,
	accentPress: '#b3ad95',
	onAccent: '#2a271f',
	accentSoft: '#c8c2aa26',
	accentText: '#d9d3bb',
	// Sits under Discord's white icons, so it is a deeper shade of the beige.
	brand: '#8a846f',
	rowIcon: beige,
	selection: '#c8c2aa26',

	link: '#d9d3bb',
	mentionText: '#ece8d6',
	mentionPill: '#c8c2aa33',
	mentionBg: '#c8c2aa14',
	replyBg: '#ffffff0d',
	keyword: '#c8c2aa40',
	code: '#1f1d17',
	codeText: '#d9d3bb',
	spoiler: '#4a463b',
	spoilerRevealed: '#3d3a30',

	positive: beige,
	warning: '#e0d8b0',
	danger: beige,
	dangerFill: beige,
	scrim: '#0f0e0bcc',
}

const day: Palette = {
	rail: '#b8b29a',
	floor: '#d4cfb9',
	panel: '#c8c2aa',
	page: '#cdc7b0',
	card: '#dcd7c3',
	popup: '#e6e2d0',
	input: '#bfb9a1',
	control: '#b9b39b',
	pressed: '#aaa48c',

	heading: '#2a271f',
	strong: '#35322a',
	text: brown,
	subtle: '#5f5a4b',
	muted: '#635e4c',
	faint: '#9c967f',

	divider: '#4d493e1a',
	border: '#4d493e33',
	borderStrong: '#4d493e59',

	accent: brown,
	accentPress: '#3d3a30',
	onAccent: '#e6e2d0',
	accentSoft: '#4d493e26',
	accentText: brown,
	brand: brown,
	rowIcon: brown,
	selection: '#4d493e26',

	link: '#3d3a30',
	mentionText: '#2a271f',
	mentionPill: '#4d493e33',
	mentionBg: '#4d493e1a',
	replyBg: '#4d493e0f',
	keyword: '#4d493e33',
	code: '#d9d4bf',
	codeText: '#3d3a30',
	spoiler: '#a29c86',
	spoilerRevealed: '#b9b39b',

	positive: brown,
	warning: '#7a5f1c',
	danger: brown,
	dangerFill: brown,
	scrim: '#2a271f59',
}

// Green and red states all use the accent, with the contrast colour on top. Do-not-disturb stays a muted red so it
// still differs from online.
const statesFor = (accent: string, onAccent: string, dnd: string) => ({
	STATUS_POSITIVE: accent,
	STATUS_ONLINE: accent,
	STATUS_SPEAKING: accent,
	STATUS_DANGER: accent,
	STATUS_POSITIVE_BACKGROUND: accent,
	STATUS_POSITIVE_TEXT: onAccent,
	ICON_STATUS_ONLINE: accent,
	TEXT_STATUS_ONLINE: accent,
	ICON_VOICE_CONNECTED: accent,
	ICON_VOICE_SPEAKING: accent,
	ICON_VOICE_MUTED: accent,
	ICON_VOICE_DISCONNECTED: accent,
	ICON_FEEDBACK_NOTIFICATION: accent,
	BADGE_SUCCESS_BACKGROUND: accent,
	BADGE_SUCCESS_TEXT: onAccent,
	BADGE_NOTIFICATION_BACKGROUND: accent,
	BADGE_NOTIFICATION_TEXT: onAccent,
	BADGE_CRITICAL_BACKGROUND: accent,
	BADGE_CRITICAL_TEXT: onAccent,
	CONTROL_CRITICAL_PRIMARY_TEXT_DEFAULT: onAccent,
	ICON_STATUS_DND: dnd,
	TEXT_STATUS_DND: dnd,
	// Header names, the server list's active icons, and the strong text colour its unread pills read.
	MOBILE_TEXT_HEADING_PRIMARY: accent,
	TEXT_STRONG: accent,
	INTERACTIVE_ICON_ACTIVE: accent,
	INTERACTIVE_ICON_HOVER: accent,
})

const dark: Look = {
	palette: night,
	extra: statesFor(beige, '#2a271f', '#e07265'),
}
const light: Look = {
	palette: day,
	extra: statesFor(brown, '#e6e2d0', '#9a3b2f'),
}

export default plugin({
	// Its background image would otherwise show as a bright slice in the server header.
	start: api => {
		setReporter(api.plugin)
		api.cleanup(() => setReporter(undefined))
		clearServerHeader(api.cleanup)
	},
	preInit({ themes }) {
		themes.registerGroup('yorha', {
			name: 'YoRHa',
			description: 'Khaki and olive-brown, after NieR: Automata.',
		})
		themes.registerTheme('yorha', 'yorha', {
			name: 'YoRHa',
			description:
				'Khaki and olive-brown surfaces from NieR: Automata, with beige on dark and dark on beige.',
			// The original's page background. It is hosted on imgur, which I could not reach to check it is still up.
			background: {
				path: 'https://i.imgur.com/PmYI9Mu.jpg',
				opacity: 0.6,
				dimming: 0.55,
			},
			getColors: lazyColors(tone, {
				dark,
				darker: dark,
				midnight: dark,
				light,
			}),
		})
	},
})
