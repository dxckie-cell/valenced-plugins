import { FileModule } from '@valenced/discord/native'

const API = 'https://api.iloveimg.com/v1'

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

/** Shrinks an image with iLoveIMG, uploads the result to catbox.moe and returns that link. Needs the user's own public key. */
export async function compressAndHost(source: Source, publicKey: string, progress: Progress = () => {}): Promise<string> {
	progress('Connecting to iLoveIMG', 0.05)
	const { token } = await json(await fetch(`${API}/auth`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ public_key: publicKey }),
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
			compression_level: 'extreme',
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
	// One big read came back cut at 260 KiB on the phone, so the file is read in pieces (a multiple of 3 bytes keeps the base64 joinable).
	let data = ''
	for (let at = 0; at < blob.size; at += 196608) data += await base64Of(blob.slice(at, at + 196608))
	if (data.length !== Math.ceil(blob.size / 3) * 4) throw new Error(`Reading the small copy failed (${data.length} characters for ${blob.size} bytes).`)
	// iLoveIMG keeps the format (a PNG stays a PNG), and a wrong name or type gets the upload rejected.
	const [ext, type] = data.startsWith('iVBOR') ? ['png', 'image/png'] : data.startsWith('UklG') ? ['webp', 'image/webp'] : data.startsWith('R0lG') ? ['gif', 'image/gif'] : ['jpg', 'image/jpeg']
	const path = `theme-backgrounds/${Date.now()}.${ext}`
	const saved = String(await FileModule.writeFile('cache', path, data, 'base64'))
	// Check the cache copy before uploading, so a broken save is named instead of showing up as a host problem.
	const back = await FileModule.readFile(saved.replace(/^file:\/\//, ''), 'base64').catch(() => '')
	if (back.length !== data.length) throw new Error(`Saving the small copy failed (${back.length} of ${data.length} characters).`)
	progress('Uploading to catbox.moe', 0.7)
	try {
		const file = { uri: saved.startsWith('file://') ? saved : `file://${saved}`, name: `image.${ext}`, type } as any
		// catbox keeps some images as 0 bytes, so a second host is tried when the stored copy is short.
		const hosts = [
			{ url: 'https://catbox.moe/user/api.php', field: 'fileToUpload', extra: { reqtype: 'fileupload' } },
			{ url: 'https://envs.sh', field: 'file', extra: {} },
		]
		let problem = ''
		for (const host of hosts) {
			const name = new URL(host.url).hostname
			progress(`Uploading to ${name}`, 0.7)
			try {
				const form = new FormData()
				for (const [k, v] of Object.entries(host.extra)) form.append(k, v)
				form.append(host.field, file)
				const link = (await (await fetch(host.url, { method: 'POST', body: form })).text()).trim()
				if (!/^https?:\/\//.test(link)) throw new Error(link || 'empty reply')
				// A HEAD reply often has no length in React Native, so the file itself is fetched and measured.
				const stored = (await (await fetch(link)).blob()).size
				if (stored !== blob.size) throw new Error(`kept ${stored} of ${blob.size} bytes`)
				progress('Done', 1)
				return link
			} catch (e) {
				problem += `${name}: ${(e as Error)?.message ?? e}. `
			}
		}
		throw new Error(problem.trim())
	} finally {
		FileModule.removeFile('cache', path)
	}
}
