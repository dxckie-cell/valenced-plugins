// The phrase lists and the opening, aside, ending, thanks, sorry, question, length and duplicate rules
// come from Tsundere Mode by hirotakammi-dotcom (https://github.com/hirotakammi-dotcom/hirotaka-plugin).

const openings = [
	'H-hey, listen!',
	'D-don’t get the wrong idea!',
	'W-well, obviously!',
	'I-I just thought you should know!',
	'N-not that it matters to me, but',
	'Ugh, you’re so troublesome...',
	'I-it’s not a big deal!',
	'F-fine, I’ll say it!',
	'Don’t make me repeat myself!',
	'Y-you really are something else...',
	'I happened to notice, that’s all!',
	'It’s not like I planned this!',
	'Hmph! Anyway,',
	'O-oh, whatever!',
	'I’m only saying this because',
	'D-don’t misunderstand!',
	'You’d better appreciate this!',
	'I guess I can tell you...',
	'N-not that I was thinking about it!',
	'This is just a little reminder, okay?',
	'W-wait, hear me out!',
	'I’m not doing this for you or anything!',
	'Honestly, what am I supposed to do with you?',
	'Fine, since you insist...',
]

const asides = [
	' (a-and don’t read too much into it)',
	' (I’m definitely not embarrassed)',
	' (hmph!)',
	' (n-not that I care)',
	' (you didn’t hear that from me)',
	' (geez...)',
	' (d-dummy)',
	' (I said what I said!)',
	' (this is totally normal)',
	' (don’t make it weird)',
	' (I’m not blushing, okay?)',
	' (whatever makes you happy...)',
	' (I guess...)',
	' (not that I was waiting)',
	' (seriously!)',
	' (keep this between us)',
	' (I-it’s fine!)',
	' (you’re welcome... probably)',
]

const endings = [
	' N-not that I care or anything!',
	' So don’t get the wrong idea, okay?',
	' Hmph! That’s all I wanted to say.',
	' I-it’s not like I’m worried about you!',
	' D-don’t make me say it twice!',
	' ...There. Happy now?',
	' A-anyway, forget I said that!',
	' It’s your problem if you misunderstand!',
	' I guess that’s good enough. Hmph!',
	' N-now stop staring!',
	' ...Not that this means anything!',
	' Don’t expect me to do it again!',
	' I’m only being honest, got it?',
	' T-there’s no hidden meaning!',
	' Just take the advice, dummy!',
	' And that’s final!',
	' W-well, whatever!',
	' I’ll pretend I didn’t say that.',
	' You’d better remember it!',
	' ...I’m done talking about this!',
	' It’s not like I wanted your attention!',
	' Hmph. Don’t make me regret this.',
	' Anyway! Moving on!',
	' D-don’t laugh!',
]

const thanksReplies = [
	'D-don’t thank me! It was nothing!',
	'Hmph, you don’t owe me anything!',
	'I just did what anyone would do, okay?',
	'W-well... you’re welcome, I guess!',
	'Don’t get used to it, dummy!',
	'I-it’s not like I wanted praise!',
	'You can repay me by not making a fuss!',
	'Hmph! Just accept the help!',
]

const sorryReplies = [
	'H-hey, it’s fine! Don’t look so worried!',
	'I-I’m not upset, okay? Probably.',
	'Forget it! Everyone makes mistakes!',
	'D-don’t think about it too much!',
	'Well... I forgive you. Just this once!',
	'It’s okay! N-not that I was worried!',
	'Hmph. Just be more careful next time!',
	'Y-you don’t have to apologize a hundred times!',
]

const questionEndings = [
	' N-not that I’m curious or anything!',
	' I-I just happened to wonder!',
	' You can answer if you want! It’s whatever!',
	' Hmph, it’s just a question!',
	' D-don’t make a big deal out of it!',
	' I’m only asking so I know, okay?',
	' ...You don’t have to answer. Unless you want to!',
	' W-well? I’m waiting! Not impatiently, though!',
]

const BURSTS = [' B-baka!', ' Hmph!', " It's not like I wanted to!"]

// Code, links, mentions, channels and emoji are kept as they are, so the message still works.
const PROTECTED = /(```[\s\S]*?```|`[^`\n]*`|https?:\/\/\S+|<(?:@[!&]?|#|a?:\w+:)\d*>|:\w+:)/

const pick = <T>(list: T[], random: () => number): T => list[Math.floor(random() * list.length)]

function tsundereText(text: string, random: () => number): string {
	return text
		.replace(/\bplease\b/gi, 'p-please')
		.replace(/(^|[.?]\s+)([A-Za-z])([A-Za-z]{2,})/g, (m, pre, a, rest) =>
			random() < 0.5 ? `${pre}${a}-${a.toLowerCase()}${rest}` : m,
		)
		.replace(/!+/g, () => pick(BURSTS, random))
}

const MAX_LENGTH = 2000

export function tsundereify(text: string, random: () => number = Math.random): string {
	const trimmed = text.trim()
	// Links, code snippets and long messages are left alone.
	if (!trimmed || trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('```') || text.length > 1600)
		return text

	// The capture group in PROTECTED puts the kept parts at the odd positions.
	const body = text
		.split(PROTECTED)
		.map((part, i) => (i % 2 ? part : tsundereText(part, random)))
		.join('')

	const lower = trimmed.toLowerCase()
	let result: string
	if (/^(thanks|thank you|thx)\b/.test(lower)) result = `${pick(thanksReplies, random)} ${body}`
	else if (/^(sorry|i'm sorry|im sorry)\b/.test(lower)) result = `${pick(sorryReplies, random)} ${body}`
	else {
		const opening = random() < 0.75 ? `${pick(openings, random)} ` : ''
		const aside = random() < 0.3 ? pick(asides, random) : ''
		const ending = /[?？]$/.test(trimmed)
			? pick(questionEndings, random)
			: random() < 0.6
				? pick(endings, random)
				: ''
		result = `${opening}${body}${aside}${ending}`
	}
	// Discord rejects messages over the limit, so send the original instead.
	return result.length <= MAX_LENGTH ? result : text
}
