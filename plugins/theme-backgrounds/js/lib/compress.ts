import { FileModule } from '@valenced/discord/native'

const API = 'https://api.iloveimg.com/v1'

const json = async (response: Response) => {
	const body: any = await response.json().catch(() => ({}))
	if (!response.ok) throw new Error(body?.error?.message ?? body?.message ?? `iLoveIMG error ${response.status}`)
	return body
}

/** A file on the phone, or a public link that iLoveIMG fetches itself. */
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
export async function compressAndHost(source: Source, publicKey: string): Promise<string> {
	const { token } = await json(await fetch(`${API}/auth`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ public_key: publicKey }),
	}))
	const auth = { Authorization: `Bearer ${token}` }
	const { server, task } = await json(await fetch(`${API}/start/compressimage`, { headers: auth }))
	const base = `https://${server}/v1`

	const form = new FormData()
	form.append('task', task)
	if (typeof source === 'string') form.append('cloud_file', source)
	else form.append('file', source as any)
	const { server_filename } = await json(await fetch(`${base}/upload`, { method: 'POST', headers: auth, body: form }))

	await json(await fetch(`${base}/process`, {
		method: 'POST',
		headers: { ...auth, 'Content-Type': 'application/json' },
		body: JSON.stringify({
			task,
			tool: 'compressimage',
			compression_level: 'extreme',
			files: [{ server_filename, filename: typeof source === 'string' ? 'image' : source.name }],
		}),
	}))
	const download = await fetch(`${base}/download/${task}`, { headers: auth })
	if (!download.ok) throw new Error(`iLoveIMG download failed (${download.status})`)
	// React Native's FormData only sends files from disk, so the result is saved to the cache first.
	const path = `theme-backgrounds/${Date.now()}.jpg`
	const saved = String(await FileModule.writeFile('cache', path, await base64Of(await download.blob()), 'base64'))
	try {
		const form = new FormData()
		form.append('reqtype', 'fileupload')
		form.append('fileToUpload', { uri: saved.startsWith('file://') ? saved : `file://${saved}`, name: 'image.jpg', type: 'image/jpeg' } as any)
		let link = ''
		// catbox sometimes answers with an empty reply, so retry like the picker does.
		for (let attempt = 0; attempt < 3 && !/^https?:\/\//.test(link); attempt++) {
			if (attempt) await new Promise(done => setTimeout(done, 1500))
			link = (await (await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: form })).text()).trim()
		}
		if (!/^https?:\/\//.test(link)) throw new Error(link || 'catbox.moe sent an empty reply.')
		return link
	} finally {
		FileModule.removeFile('cache', path)
	}
}
