const API = 'https://api.iloveimg.com/v1'
// The author's public iLoveIMG key. It can only start tasks that use up the author's credits.
const PUBLIC_KEY = 'project_public_7c1d0183c81b69193391740fc2b373a4_RBfUrc404340b82bae89455ec6cfb0054920d'

const json = async (response: Response, step = 'request') => {
	const body: any = await response.json().catch(() => ({}))
	if (!response.ok) throw new Error(body?.error?.message ?? body?.message ?? `iLoveIMG ${step} failed (${response.status}${body?.error?.type ? ` ${body.error.type}` : ''})`)
	return body
}

/** A file on the phone, or a public link that iLoveIMG fetches itself. */
export type Progress = (text: string, fraction: number) => void

export type Source = { uri: string; name: string; type: string } | string

function base64Of(blob: Blob): Promise<string> {
	return new Promise((done, fail) => {
		const reader = new FileReader()
		reader.onerror = () => fail(new Error('Could not read the compressed image.'))
		reader.onload = () => done(String(reader.result).split(',')[1] ?? '')
		reader.readAsDataURL(blob)
	})
}

/** Shrinks an image with iLoveIMG, uploads the result to catbox.moe and returns that link. */
export async function compressAndHost(source: Source, progress: Progress = () => {}): Promise<string> {
	progress('Connecting to iLoveIMG', 0.05)
	const { token } = await json(await fetch(`${API}/auth`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ public_key: PUBLIC_KEY }),
	}), 'sign-in')
	const auth = { Authorization: `Bearer ${token}` }
	const { server, task } = await json(await fetch(`${API}/start/compressimage`, { headers: auth }), 'start')
	const base = `https://${server}/v1`
	progress('Sending the image to iLoveIMG', 0.15)

	const form = new FormData()
	form.append('task', task)
	if (typeof source === 'string') form.append('cloud_file', source)
	else form.append('file', source as any)
	const { server_filename } = await json(await fetch(`${base}/upload`, { method: 'POST', headers: auth, body: form }), 'upload')

	progress('Compressing', 0.4)
	const done = await json(await fetch(`${base}/process`, {
		method: 'POST',
		headers: { ...auth, 'Content-Type': 'application/json' },
		body: JSON.stringify({
			task,
			tool: 'compressimage',
			compression_level: 'low',
			files: [{ server_filename, filename: typeof source === 'string' ? 'image' : source.name }],
		}),
	}), 'compress')
	progress('Downloading the small copy', 0.55)
	const download = await fetch(`${base}/download/${task}`, { headers: auth })
	if (!download.ok) throw new Error(`iLoveIMG download failed (${download.status})`)
	// React Native's FormData only sends files from disk, so the result is saved to the cache first.
	const blob = await download.blob()
	// The reply names the size it made; a shorter file means the download was cut off.
	if (done.output_filesize && blob.size !== done.output_filesize) throw new Error(`Download cut off (${blob.size} of ${done.output_filesize} bytes).`)
	// iLoveIMG keeps the format (a PNG stays a PNG), and a wrong name or type gets the upload rejected.
	const head = await base64Of(blob.slice(0, 12))
	const [ext, type] = head.startsWith('iVBOR') ? ['png', 'image/png'] : head.startsWith('UklG') ? ['webp', 'image/webp'] : head.startsWith('R0lG') ? ['gif', 'image/gif'] : ['jpg', 'image/jpeg']
	progress('Uploading to catbox.moe', 0.7)
	// React Native's FormData reads a file from disk and cuts it at 260 KiB here, so the multipart body is built around the downloaded blob itself.
	// catbox keeps one copy per file content, so a broken copy stored by an earlier try would be handed back for the same bytes. A few spare bytes after the image (PNG and JPEG ignore them) make this upload new.
	const spare = ext === 'png' || ext === 'jpg' ? `\n${Date.now().toString(36)}` : ''
	const boundary = `----bg${Date.now().toString(36)}`
	const body = new Blob([
		`--${boundary}\r\nContent-Disposition: form-data; name="reqtype"\r\n\r\nfileupload\r\n` +
			`--${boundary}\r\nContent-Disposition: form-data; name="fileToUpload"; filename="image.${ext}"\r\nContent-Type: ${type}\r\n\r\n`,
		blob,
		`${spare}\r\n--${boundary}--\r\n`,
	])
	let link = ''
	// catbox sometimes answers with an empty reply, so retry like the picker does.
	for (let attempt = 0; attempt < 3 && !/^https?:\/\//.test(link); attempt++) {
		if (attempt) await new Promise(done => setTimeout(done, 1500))
		link = (await (await fetch('https://catbox.moe/user/api.php', {
			method: 'POST',
			headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
			body,
		})).text()).trim()
	}
	if (!/^https?:\/\//.test(link)) throw new Error(link || 'catbox.moe sent an empty reply.')
	// catbox answers with a link even when the upload was cut short, which shows as a black image.
	const stored = (await (await fetch(link)).blob()).size
	if (stored !== blob.size + spare.length) throw new Error(`catbox.moe kept ${stored} of ${blob.size + spare.length} bytes.`)
	progress('Done', 1)
	return link
}
