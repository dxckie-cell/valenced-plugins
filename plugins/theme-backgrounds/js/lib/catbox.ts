export type Progress = (text: string, fraction: number) => void

/** Posts a file upload to catbox.moe and returns the link. catbox sometimes answers 200 with no link, so it tries three times. */
export async function postToCatbox(
	body: FormData | Blob,
	headers?: Record<string, string>,
): Promise<string> {
	let text = ''
	for (
		let attempt = 0;
		attempt < 3 && !/^https?:\/\//.test(text);
		attempt++
	) {
		if (attempt) await new Promise(done => setTimeout(done, 1500))
		text = (
			await (
				await fetch('https://catbox.moe/user/api.php', {
					method: 'POST',
					headers,
					body,
				})
			).text()
		).trim()
	}
	if (!/^https?:\/\//.test(text))
		throw new Error(
			text ||
				'catbox.moe sent an empty reply three times. Try again in a minute.',
		)
	return text
}
