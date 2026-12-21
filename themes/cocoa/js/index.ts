/// <reference types="@valenced/themes-api" />

import { lazyColors } from '../../../shared/theme-kit'
import type { Look, Palette, Tone } from '../../../shared/theme-kit'

// Caramel brown from the median skin tone. Every surface and text colour shares its hue. Dark text on it reaches 5.4:1.
const primary = '#b68574'
const onPrimary = '#1d0f08'

// Discord's greys become cocoa browns: near-black espresso for the dark bases, cream for Light.
const tone: Tone = {
	greys: [
		['#000000', '#090201'],
		['#312c2a', '#180b07'],
		['#383230', '#221510'],
		['#403936', '#31221d'],
		['#49413f', '#42322d'],
		['#625855', '#5a4943'],
		['#89817e', '#82736e'],
		['#9e9693', '#a3948f'],
		['#b1aba9', '#b7afad'],
		['#c9c5c4', '#d0c9c6'],
		['#f1efee', '#ede6e3'],
		['#f3f3f4', '#f4edea'],
		['#fbfbfb', '#fcf5f2'],
		['#ffffff', '#ffffff'],
	],
	// Red and green are the primary too, so errors, badges, voice and online states all match.
	hues: {
		red: primary,
		orange: '#e8873a',
		yellow: '#e8b84a',
		green: primary,
		teal: '#4aa8a0',
		blue: '#5a8fd0',
		blurple: '#9c6d5d',
		purple: '#9a6a9a',
		pink: '#d9729a',
	},
}

const night: Palette = {
	rail: '#170c09',
	floor: '#211510',
	panel: '#1c110c',
	page: '#281a16',
	card: '#31221d',
	popup: '#3c2c27',
	input: '#1d120d',
	control: '#44322c',
	pressed: '#503d37',

	heading: '#f8f4f2',
	strong: '#f0eae8',
	text: '#dad0cc',
	subtle: '#b7a7a2',
	muted: '#93827c',
	faint: '#665752',

	divider: '#b685741a',
	border: '#b6857433',
	borderStrong: '#b6857459',

	accent: primary,
	accentPress: '#9c6d5d',
	onAccent: onPrimary,
	accentSoft: '#b6857426',
	accentText: '#deb2a3',
	// Sits under Discord's white icons, so it is a deeper shade of the primary.
	brand: '#9c6d5d',
	rowIcon: primary,
	selection: '#b6857426',

	link: '#deb2a3',
	mentionText: '#e7d2cb',
	mentionPill: '#b6857433',
	mentionBg: '#b6857414',
	replyBg: '#ffffff0d',
	keyword: '#b6857440',
	code: '#130906',
	codeText: '#deb2a3',
	spoiler: '#44332d',
	spoilerRevealed: '#31221d',

	positive: primary,
	warning: '#f0d28a',
	danger: primary,
	dangerFill: primary,
	scrim: '#0a0503cc',
}

const day: Palette = {
	rail: '#e5dcd8',
	floor: '#faf6f4',
	panel: '#f0eae8',
	page: '#f0eae8',
	card: '#ffffff',
	popup: '#ffffff',
	input: '#eae1dd',
	control: '#e3d6d2',
	pressed: '#d2c3be',

	heading: '#21110c',
	strong: '#2b1a15',
	text: '#43312b',
	subtle: '#62514b',
	muted: '#776762',
	faint: '#a89b97',

	divider: '#2a150c14',
	border: '#2a150c21',
	borderStrong: '#2a150c40',

	accent: primary,
	accentPress: '#9c6d5d',
	onAccent: onPrimary,
	accentSoft: '#b6857433',
	// The primary is too light for text on cream, so text and links use a deeper shade.
	accentText: '#875544',
	brand: '#9c6d5d',
	rowIcon: '#9c6d5d',
	selection: '#b6857426',

	link: '#744434',
	mentionText: '#744434',
	mentionPill: '#b6857440',
	mentionBg: '#b685741f',
	replyBg: '#2a150c0a',
	keyword: '#b6857459',
	code: '#f1eae7',
	codeText: '#744434',
	spoiler: '#c7bab6',
	spoilerRevealed: '#e3d6d2',

	positive: '#875544',
	warning: '#8a6310',
	danger: '#875544',
	dangerFill: primary,
	scrim: '#2a150c59',
}

// Green and red states all use the primary, with dark text on top. Do-not-disturb stays red so it
// still differs from online.
const states = {
	STATUS_POSITIVE: primary,
	STATUS_ONLINE: primary,
	STATUS_SPEAKING: primary,
	STATUS_DANGER: primary,
	STATUS_POSITIVE_BACKGROUND: primary,
	STATUS_POSITIVE_TEXT: onPrimary,
	ICON_STATUS_ONLINE: primary,
	TEXT_STATUS_ONLINE: primary,
	ICON_VOICE_CONNECTED: primary,
	ICON_VOICE_SPEAKING: primary,
	ICON_VOICE_MUTED: primary,
	ICON_VOICE_DISCONNECTED: primary,
	ICON_FEEDBACK_NOTIFICATION: primary,
	BADGE_SUCCESS_BACKGROUND: primary,
	BADGE_SUCCESS_TEXT: onPrimary,
	BADGE_NOTIFICATION_BACKGROUND: primary,
	BADGE_NOTIFICATION_TEXT: onPrimary,
	BADGE_CRITICAL_BACKGROUND: primary,
	BADGE_CRITICAL_TEXT: onPrimary,
	CONTROL_CRITICAL_PRIMARY_TEXT_DEFAULT: onPrimary,
	ICON_STATUS_DND: '#e0584f',
	TEXT_STATUS_DND: '#e0584f',
}

// Usernames without a role colour read Discord's heading colour. The active icon colour covers the server-list dots.
// Light uses a deeper shade, since the primary is too pale on cream.
const dark: Look = {
	palette: night,
	extra: {
		...states,
		MOBILE_TEXT_HEADING_PRIMARY: primary,
		// Server list pills read the strong text colour.
		TEXT_STRONG: primary,
		INTERACTIVE_ICON_ACTIVE: primary,
		INTERACTIVE_ICON_HOVER: primary,
	},
}
const light: Look = {
	palette: day,
	extra: {
		...states,
		MOBILE_TEXT_HEADING_PRIMARY: '#875544',
		// Server list pills read the strong text colour.
		TEXT_STRONG: '#875544',
		INTERACTIVE_ICON_ACTIVE: '#875544',
		INTERACTIVE_ICON_HOVER: '#875544',
	},
}

export default plugin({
	preInit({ themes }) {
		themes.registerGroup('cocoa', {
			name: 'Cocoa',
			description: 'Warm browns with a caramel accent.',
		})
		themes.registerTheme('cocoa', 'cocoa', {
			name: 'Cocoa',
			description:
				'Espresso surfaces with a caramel accent, or a cream day on Light.',
			getColors: lazyColors(tone, {
				dark,
				darker: dark,
				midnight: dark,
				light,
			}),
		})
	},
})
