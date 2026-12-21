export type UploadFile = { uri: string; name: string; type: string }

function post(
	file: UploadFile,
	onProgress?: (fraction: number) => void,
): Promise<string> {
	// fetch cannot report upload progress, XMLHttpRequest can.
	return new Promise((resolve, reject) => {
		const form = new FormData()
		form.append('reqtype', 'fileupload')
		form.append('fileToUpload', file as any)
		const xhr = new XMLHttpRequest()
		xhr.open('POST', 'https://catbox.moe/user/api.php')
		xhr.upload.onprogress = e => {
			if (e.lengthComputable && e.total > 0)
				onProgress?.(e.loaded / e.total)
		}
		xhr.onload = () => resolve(String(xhr.responseText ?? '').trim())
		xhr.onerror = () =>
			reject(
				new Error(
					'Network error while uploading. Check the connection and try again.',
				),
			)
		xhr.ontimeout = () =>
			reject(new Error('The upload timed out. Try again.'))
		xhr.send(form)
	})
}

/** Uploads a file to catbox.moe and returns the link. catbox sometimes answers 200 with no link, so it tries three times. */
export async function uploadToCatbox(
	file: UploadFile,
	onProgress?: (fraction: number) => void,
): Promise<string> {
	let text = ''
	for (
		let attempt = 0;
		attempt < 3 && !/^https?:\/\//.test(text);
		attempt++
	) {
		if (attempt) await new Promise(done => setTimeout(done, 1500))
		onProgress?.(0)
		text = await post(file, onProgress)
	}
	if (!/^https?:\/\//.test(text))
		throw new Error(
			text ||
				'catbox.moe sent an empty reply three times. Try again in a minute.',
		)
	return text
}
