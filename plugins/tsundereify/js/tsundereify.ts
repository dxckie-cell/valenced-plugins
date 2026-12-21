// The opening, aside, ending and question phrase lists, and the opening, aside, ending, question, length
// and duplicate rules, come from Tsundere Mode by hirotakammi-dotcom
// (https://github.com/hirotakammi-dotcom/hirotaka-plugin).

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
	'Ugh, fine, listen up!',
	'D-don’t look at me like that!',
	'I-it’s not like I’m doing this for you, but',
	'Hmph, I only have a second, so',
	'Tch, you’re hopeless...',
	'L-look, I’m only going to say this once!',
	'S-shut up and listen!',
	'I’m not nervous, okay?!',
	'Geez, do I have to explain everything?',
	'W-whatever, it’s not important, but',
	'D-don’t laugh, but',
	'B-baka, pay attention!',
	'T-tch, don’t get used to this!',
	'I-I’m not saying this because I care, okay?!',
	'S-so, um... I have something to say!',
	'Hmph, I suppose someone has to say it:',
	'L-listen carefully, baka!',
	'D-don’t interrupt me, I’m talking!',
	'You’d better be listening, because',
	'Ugh, fine, if you really want to know,',
	'I-it’s not like I’ve been thinking about this all day, but',
	'D-don’t make that face, I’m just saying that',
	'Hmph, don’t say I never did anything for you:',
	'O-okay, just this once,',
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
	' (d-don’t stare at me like that)',
	' (it’s not like I’m smiling)',
	' (tch...)',
	' (you’re such an idiot)',
	' (I-I didn’t mean it like that!)',
	' (my face isn’t red, shut up!)',
	' (don’t get a big head, okay?)',
	' (hmph, as if I’d admit it)',
	' (I-it’s just a coincidence!)',
	' (don’t say anything!)',
	' (w-what are you looking at?!)',
	' (I-it’s not like I memorized it!)',
	' (d-don’t make me explain myself!)',
	' (I-I’m just being polite!)',
	' (stop grinning, baka!)',
	' (don’t you dare laugh!)',
	' (this is purely a coincidence!)',
	' (it’s not like I put effort into this!)',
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
	' B-baka! I didn’t mean anything by it!',
	' Tch, I can’t believe I said that out loud.',
	' I-it’s not like I was hoping you’d notice!',
	' D-don’t read into it, idiot!',
	' Now go away... n-not that I want you to!',
	' Hmph! You’re impossible.',
	' ...F-forget it, I didn’t say anything!',
	' I’m only telling you because you’d be lost otherwise!',
	' D-don’t you dare tell anyone I said that!',
	' That’s all! Don’t make this weird!',
	' H-hmph! I’m only being nice because I’m in a good mood!',
	' D-don’t smirk at me like that!',
	' Tch, why am I even explaining this to you?',
	' I-it’s not like I want you to answer or anything!',
	' Y-you’d better not tell anyone about this!',
	' Hmph. Just don’t embarrass me, okay?',
	' ...Y-you’re welcome in advance, baka!',
	' Don’t think too hard about it, idiot!',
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
	' D-don’t get the wrong idea, I’m just asking!',
	' Answer already, baka! I’m not nervous!',
	' It’s not like I’ve been thinking about it all day!',
	' Hmph! Don’t keep me waiting!',
	' ...I-I’m only asking to be polite!',
	' W-well? Don’t just stare at me, answer!',
	' ...I-I’m not nervous about the answer or anything!',
	' Hmph, take your time. N-not that I’m waiting!',
]

type Rule = { match: RegExp; leads: string[]; tails: string[] }

// Spoken in the sender's own voice and built around what they actually wrote: {t} is the matched
// word (stuttered at the start of the line), the rest of the message follows, and the tail comes last.
const rules: Rule[] = [
	{
		match: /^(i love you|love you|ily|i like you)\b/i,
		leads: ['{t}', 'S-so, um... {t}', 'W-well... {t}'],
		tails: [
			'... D-don’t make me say it again, baka!',
			'... S-stop staring at me! My face isn’t red!',
			'... F-forget I said anything!',
			'... I-it’s not like I’m embarrassed or anything!',
		],
	},
	{
		match: /^(i miss you|miss you)\b/i,
		leads: ['{t}', 'W-well... {t}', 'T-tch... {t}'],
		tails: [
			'... N-not that I was lonely or anything!',
			'... D-don’t get a big head, it’s only a little!',
			'... It was just too quiet, that’s all!',
		],
	},
	{
		match: /^(hi|hello|hey|yo|sup|good (morning|afternoon|evening))\b/i,
		leads: ['{t}', 'O-oh, {t}', 'W-well... {t}'],
		tails: [
			'... It’s not like I was waiting for you!',
			'... N-not that I was looking for you or anything!',
			'... D-don’t get the wrong idea, I was just passing by!',
			'... I-it’s just a greeting, okay?!',
		],
	},
	{
		match: /^(bye|goodbye|good night|goodnight|gn|cya|see you|ttyl|brb|afk|gtg|g2g)\b/i,
		leads: ['{t}', 'F-fine, {t}', 'W-well... {t}'],
		tails: [
			'... It’s not like I’ll miss you!',
			'... D-don’t think I’ll be lonely without you!',
			'... D-don’t stay away too long! ...I mean, whatever!',
			'... N-not that I want you to come back soon!',
		],
	},
	{
		match: /^(thanks|thank you|thx|ty)\b/i,
		leads: ['{t}', 'W-well... {t}', 'T-tch... {t}'],
		tails: [
			'... N-not that I’m grateful or anything!',
			'... D-don’t get the wrong idea, okay?!',
			'... I-it’s not like I needed the help!',
			'... B-but only this once!',
		],
	},
	{
		match: /^(sorry|i'm sorry|im sorry|my bad|oops|whoops|apologies)\b/i,
		leads: ['{t}', 'F-fine, {t}', 'T-tch... {t}'],
		tails: [
			'... I-it’s not like I wanted to bother you!',
			'... D-don’t make me say it twice, baka!',
			'... It’s not like it was entirely my fault!',
			'... Just forgive me already, okay?!',
		],
	},
	{
		match: /^(congrats|congratulations|gg|well done|good job|nice one)\b/i,
		leads: ['{t}', 'W-well... {t}', 'H-hmph, {t}'],
		tails: [
			'... N-not that I’m proud of you or anything!',
			'... D-don’t let it go to your head, baka!',
			'... I-I knew you could do it! ...N-not that I ever doubted you!',
			'... Y-you did okay, I guess!',
		],
	},
	{
		match: /^(welcome back|wb)\b/i,
		leads: ['{t}', 'O-oh, {t}', 'T-tch, {t}'],
		tails: [
			'... N-not that I was waiting for you!',
			'... Y-you took your time, baka!',
			'... I-it’s not like I missed you or anything!',
		],
	},
	{
		match: /^(good luck|goodluck|gl|all the best)\b/i,
		leads: ['{t}', 'W-well... {t}', 'H-hmph, {t}'],
		tails: [
			'... N-not that I’m cheering for you!',
			'... D-don’t you dare lose, baka!',
			'... I-it’s not like I’m worried about you!',
			'... Do your best, o-or I’ll be annoyed!',
		],
	},
	{
		match: /^(happy birthday|hbd)\b/i,
		leads: ['{t}', 'W-well... {t}'],
		tails: [
			'... I-it’s not like I remembered on purpose!',
			'... D-don’t get used to me being nice, baka!',
			'... I-I didn’t get you a present or anything! ...Maybe.',
			'... Y-you’re a year older now, so act like it!',
		],
	},
	{
		match: /^(yes|yeah|yep|yup|ok|okay|sure)\b/i,
		leads: ['{t}', 'F-fine, {t}', 'W-well, {t}'],
		tails: [
			'... if you insist!',
			'... N-not that I’m happy about it!',
			'... D-don’t make a big deal out of it!',
		],
	},
	{
		match: /^(no|nope|nah)\b/i,
		leads: ['{t}', 'T-tch, {t}'],
		tails: [
			'... B-baka, obviously not!',
			'... D-don’t ask me weird things!',
			'... A-and don’t pout about it!',
		],
	},
	{
		match: /^(please|pls|plz)\b/i,
		leads: ['{t}', 'W-well... {t}'],
		tails: [
			'... D-don’t think I’m begging, okay?!',
			'... I-it’s not like I need this!',
			'... B-but only because it’s you! ...I mean, whatever!',
		],
	},
	{
		match: /^(wow|omg|oh my god|whoa|woah)\b/i,
		leads: ['{t}', 'W-well... {t}'],
		tails: [
			'... I-it’s not like I’m surprised or anything!',
			'... D-don’t look at me, I’m fine!',
			'... T-that’s not cool! ...I mean, it’s just... whatever!',
		],
	},
	{
		match: /^(idk|i don'?t know|i dunno)\b/i,
		leads: ['{t}', 'W-well... {t}'],
		tails: [
			'... D-don’t make me think so hard, baka!',
			'... It’s not like I’m clueless! ...Maybe a little.',
			'... Y-you’d better not laugh!',
		],
	},
]

// What the message is about, so the phrases around it fit: each mood swaps in its own phrases most of the time.
type Mood = {
	when: (text: string) => boolean
	openings: string[]
	asides: string[]
	endings: string[]
}

const test = (pattern: RegExp) => (text: string) => pattern.test(text)

const moods: Mood[] = [
	{
		when: test(
			/\b(sad|tired|exhausted|sick|lonely|stressed|depressed|upset|crying|headache|bad day|can'?t sleep|so done)\b/i,
		),
		openings: [
			'H-hey... are you okay? N-not that I’m worried!',
			'D-don’t put on that face, baka!',
			'Ugh, you sound awful...',
			'T-take it easy, okay? ...Not that I care!',
		],
		asides: [
			' (r-rest properly, okay?)',
			' (I’m not worried, d-don’t misunderstand!)',
			' (you’re not alone, idiot)',
		],
		endings: [
			' G-go rest, baka! It’s not like I’m worried about you!',
			' ...If you need anything, I-I guess I could listen. Just this once!',
			' D-don’t push yourself too hard, idiot!',
			' Drink some water, sleep properly... n-not that I care!',
		],
	},
	{
		when: test(
			/\b(happy|yay+|excited|i won|we won|passed|got it|did it|finally|promoted|good news)\b/i,
		),
		openings: [
			'Hmph, c-congratulations, I guess!',
			'W-well, good for you!',
			'D-don’t look so smug about it!',
		],
		asides: [
			' (I-I’m happy for you... a little!)',
			' (don’t get too full of yourself!)',
			' (n-not that I was cheering for you!)',
		],
		endings: [
			' I-I knew you could do it! ...N-not that I ever doubted you!',
			' Don’t let it go to your head, baka!',
			' ...Good job. Don’t make me say it twice!',
		],
	},
	{
		when: test(
			/\b(angry|mad|annoyed|annoying|hate|furious|pissed|ugh+|stupid)\b/i,
		),
		openings: [
			'C-calm down, baka!',
			'Geez, what happened this time?',
			'Tch, I get it, I get it!',
		],
		asides: [
			' (b-breathe, idiot)',
			' (I’d be mad too... n-not that I’m on your side!)',
		],
		endings: [
			' D-don’t take it out on me, baka!',
			' ...If it helps, I-I guess you can vent to me. Just this once!',
			' Hmph, that person is the idiot here!',
		],
	},
	{
		when: test(
			/\b(you('re| are) (so )?(cute|pretty|cool|smart|amazing|great|awesome|the best)|proud of you|i admire you)\b/i,
		),
		openings: [
			'I-I’m only saying this objectively!',
			'D-don’t get the wrong idea, this is just a fact!',
		],
		asides: [
			' (I-it’s just an observation, okay?!)',
			' (d-don’t let it go to your head!)',
		],
		endings: [
			' ...N-not that I mean it in any special way!',
			' D-don’t look at me like that, I’m only being honest!',
			' F-forget I said that, baka!',
		],
	},
	{
		when: test(/\b(help|need you|can you|could you|will you|would you)\b/i),
		openings: [
			'Ugh, I have to ask you something...',
			'T-tch, I hate asking, but',
			'D-don’t laugh, but',
		],
		asides: [
			' (I-I wouldn’t ask if it wasn’t important!)',
			' (d-don’t make a big deal out of it!)',
		],
		endings: [
			' ...I-I’d do the same for you! Maybe.',
			' D-don’t make me beg, baka!',
			' It’s not like I can’t do it myself! ...I just don’t want to!',
		],
	},
	{
		when: test(/\b(lol|lmao|rofl|haha+|hehe+)\b/i),
		openings: [
			'I’m not laughing, okay?!',
			'S-stop it, you’re going to make me laugh!',
		],
		asides: [
			' (d-don’t think I’m enjoying this!)',
			' (I-I wasn’t laughing, my mouth just moved!)',
		],
		endings: [
			' ...D-don’t get the wrong idea, it was only a little funny!',
			' Hmph, don’t tell anyone I laughed!',
			' ...W-what are you looking at, baka?!',
		],
	},
	{
		when: test(
			/\b(hungry|eat|eating|food|dinner|lunch|breakfast|cake|ramen|pizza)\b/i,
		),
		openings: [
			'I-it’s not like I’m hungry or anything!',
			'T-tch, now I’m getting hungry too!',
		],
		asides: [
			' (n-not that I wanted to share!)',
			' (I only noticed because I was passing by!)',
		],
		endings: [
			' ...I-if you’re eating, save me some. N-not that I want any!',
			' Don’t skip meals, baka! I-it’s not like I’m worried!',
		],
	},
	{
		when: text =>
			text.replace(/[^A-Za-z]/g, '').length >= 4 &&
			text === text.toUpperCase(),
		openings: ['D-don’t yell, baka!', 'W-why are you shouting?!'],
		asides: [' (I-I’m not shouting!)', ' (d-don’t look at me!)'],
		endings: [
			' ...S-sorry, I got carried away! D-don’t stare!',
			' Why am I shouting?! Forget it!',
		],
	},
	{
		when: test(/(\.\.\.|…)$/),
		openings: ['H-hey, don’t go quiet on me!', 'W-well...'],
		asides: [' (s-say it already, idiot)', ' (I-I’m not hesitating!)'],
		endings: [
			' ...D-don’t trail off like that, just say it properly!',
			' ...W-what were you going to say?! Tell me already!',
		],
	},
]

// Question endings that fit the kind of question.
const questionKinds: [RegExp, string[]][] = [
	[
		/^why\b/i,
		[
			' ...N-not that I’m dying to know the reason!',
			' Come on, explain it properly, baka!',
			' I-I’m only asking so I can understand you!',
		],
	],
	[
		/^how\b/i,
		[
			' T-tell me properly! It’s not like I want to try it myself!',
			' Don’t skip the details, idiot!',
			' ...I-I’m just curious about how, that’s all!',
		],
	],
	[
		/^(what|which)\b/i,
		[
			' Hmph, just answer already!',
			' I-I’m not that interested, but tell me!',
			' D-don’t make me guess, baka!',
		],
	],
	[
		/^(when|where|who)\b/i,
		[
			' ...N-not that I plan to be there!',
			' Tell me already! I’m not impatient!',
			' I-it’s just to know, okay?!',
		],
	],
	[
		/^(do|does|did|are|is|can|could|will|would|have|has|should)\b/i,
		[
			' Answer honestly, baka! ...N-not that it matters!',
			' Y-you can say no! ...But I’d rather you didn’t, I mean— forget it!',
			' D-don’t overthink it, just say yes or no!',
			' I-I’m only asking to be polite, okay?!',
		],
	],
]

const BURSTS = [' B-baka!', ' Hmph!', ' It’s not like I wanted to!']

// Code, links, mentions, channels and emoji are kept as they are, so the message still works.
const PROTECTED =
	/(```[\s\S]*?```|`[^`\n]*`|https?:\/\/\S+|<(?:@[!&]?|#|a?:\w+:)\d*>|:\w+:)/
const ENDS_PROTECTED = new RegExp(`(?:${PROTECTED.source})$`)
// An opening that ends like this carries on into the message, so the message starts in lowercase.
const LEADS_IN = /(,|:|\b(but|because|so|that))$/i

const pick = <T>(list: T[], random: () => number): T =>
	list[Math.floor(random() * list.length)]

function tsundereText(text: string, random: () => number): string {
	return text
		.replace(/\bplease\b/gi, 'p-please')
		.replace(/(^|[.?]\s+)([A-Za-z])([A-Za-z]{2,})/g, (m, pre, a, rest) =>
			random() < 0.5 ? `${pre}${a}-${a.toLowerCase()}${rest}` : m,
		)
		.replace(/!+/g, m =>
			random() < 0.5 ? `${m}${pick(BURSTS, random)}` : m,
		)
}

// The capture group in PROTECTED puts the kept parts at the odd positions.
const transform = (text: string, random: () => number) =>
	text
		.split(PROTECTED)
		.map((part, i) => (i % 2 ? part : tsundereText(part, random)))
		.join('')

const stutter = (word: string) =>
	`${word[0].toUpperCase()}-${word[0].toLowerCase()}${word.slice(1)}`
const fixI = (word: string) => word.toLowerCase().replace(/\bi\b/g, 'I')

const MAX_LENGTH = 2000

export function tsundereify(
	text: string,
	random: () => number = Math.random,
): string {
	const trimmed = text.trim()
	// Links, code snippets and long messages are left alone.
	if (
		!trimmed ||
		trimmed.startsWith('/') ||
		/^https?:\/\//i.test(trimmed) ||
		trimmed.startsWith('```') ||
		text.length > 1600
	)
		return text

	let result: string
	const rule = rules.find(r => r.match.test(trimmed))
	if (rule) {
		const trigger = trimmed.match(rule.match)![0]
		const rest = transform(
			trimmed.slice(trigger.length).replace(/^[\s,.!?~…-]+/, ''),
			random,
		)
		const lead = pick(rule.leads, random)
			.replace(/^\{t\}/, stutter(fixI(trigger)))
			.replace('{t}', fixI(trigger))
		// The tail starts with its own ellipsis, so it follows an unfinished message directly.
		const glue =
			rest && (/[.!?…~]$/.test(rest) || ENDS_PROTECTED.test(rest))
				? ' '
				: ''
		result = `${rest ? `${lead} ${rest}` : lead}${glue}${pick(rule.tails, random)}`
	} else {
		const words = trimmed.split(/\s+/).length
		const long = words > 35
		const mood = moods.find(m => m.when(trimmed))
		// Most of the time a mood supplies its own phrases, so they match what the message is about.
		const pool = (
			key: 'openings' | 'asides' | 'endings',
			base: string[],
		) => (mood && random() < 0.7 ? mood[key] : base)

		const opening =
			words > 3 && random() < (long ? 0.4 : 0.75)
				? pick(pool('openings', openings), random)
				: ''
		const aside =
			random() < (long ? 0.15 : 0.3)
				? pick(pool('asides', asides), random)
				: ''
		const kind = questionKinds.find(([pattern]) => pattern.test(trimmed))
		const isQuestion = /[?？]$/.test(trimmed)
		const ending = isQuestion
			? pick(kind && random() < 0.8 ? kind[1] : questionEndings, random)
			: // Every message gets at least one phrase.
				random() < (long && opening ? 0.2 : 0.6) || (!opening && !aside)
				? pick(pool('endings', endings), random)
				: ''

		let body = transform(text, random)
		if (opening && LEADS_IN.test(opening))
			body = body.replace(/^(?!I\b)([A-Z])(?=[a-z-])/, c =>
				c.toLowerCase(),
			)
		// Without its own full stop the message would run straight into the aside or ending.
		if (
			(aside || ending) &&
			!/[.!?…~]$/.test(body.trimEnd()) &&
			!ENDS_PROTECTED.test(body.trimEnd())
		)
			body = `${body.trimEnd()}.`
		result = `${opening ? `${opening} ` : ''}${body}${aside}${ending}`
	}
	// Discord rejects messages over the limit, so send the original instead.
	return result.length <= MAX_LENGTH ? result : text
}
