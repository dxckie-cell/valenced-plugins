const API = 'https://api.iloveimg.com/v1'

const json = async (response: Response) => {
	const body: any = await response.json().catch(() => ({}))
	if (!response.ok) throw new Error(body?.error?.message ?? body?.message ?? `iLoveIMG error ${response.status}`)
	return body
}

/** A file on the phone, or a public link that iLoveIMG fetches itself. */
export type Source = { uri: string; name: string; type: string } | string

function bytesOf(blob: Blob): Promise<Uint8Array> {
	return new Promise((done, fail) => {
		const reader = new FileReader()
		reader.onerror = () => fail(new Error('Could not read the compressed image.'))
		reader.onload = () => {
			const binary = atob(String(reader.result).split(',')[1] ?? '')
			done(Uint8Array.from(binary, c => c.charCodeAt(0)))
		}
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
	const bytes = await bytesOf(await download.blob())

	// React Native's FormData only sends files from disk, so the multipart body is built by hand.
	const enc = new TextEncoder()
	const boundary = `----bg${Date.now().toString(36)}`
	const head = enc.encode(
		`--${boundary}\r\nContent-Disposition: form-data; name="reqtype"\r\n\r\nfileupload\r\n` +
			`--${boundary}\r\nContent-Disposition: form-data; name="fileToUpload"; filename="image.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
	)
	const tail = enc.encode(`\r\n--${boundary}--\r\n`)
	const body = new Uint8Array(head.length + bytes.length + tail.length)
	body.set(head, 0)
	body.set(bytes, head.length)
	body.set(tail, head.length + bytes.length)
	const reply = await fetch('https://catbox.moe/user/api.php', {
		method: 'POST',
		headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
		body,
	})
	const link = (await reply.text()).trim()
	if (!/^https?:\/\//.test(link)) throw new Error(link || 'catbox.moe sent an empty reply.')
	return link
}
