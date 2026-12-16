import { ToastActionCreators } from '@valenced/discord/actions'
import { Alert, NativeModules } from 'react-native'

function toast(text: string) {
	try {
		const creators = ToastActionCreators as any
		if (typeof creators.openMana === 'function') creators.openMana('ThemeBackgroundsToast', { text })
		else creators.open({ key: 'ThemeBackgroundsToast', content: text }, { text })
	} catch {
		/* a missing toast must never stop the upload */
	}
}

/** Lets the user pick a photo with Discord's own image picker, uploads it to catbox.moe and returns the link. */
// The two tokens are fixed values in Postimages' own API, which also needs the person's key (found in imgup's source).
async function uploadToPostimages(file: { uri: string; name: string; type: string }, key: string) {
	const form = new FormData()
	form.append('key', key)
	form.append('o', '2b819584285c102318568238c7d4a4c7')
	form.append('m', 'fb733cccce28e7db3ff9f17d7ccff3d1')
	form.append('version', '1.0.1')
	form.append('name', 'img')
	form.append('type', file.type.includes('png') ? 'png' : 'jpg')
	// The API takes the picture as base64 text, not as a file part.
	const blob = await (await fetch(file.uri)).blob()
	const base64 = await new Promise<string>((done, fail) => {
		const reader = new FileReader()
		reader.onload = () => done(String(reader.result).split(',')[1] ?? '')
		reader.onerror = () => fail(reader.error)
		reader.readAsDataURL(blob)
	})
	form.append('image', base64)
	const response = await fetch('https://api.postimage.org/1/upload', { method: 'POST', body: form })
	const xml = await response.text()
	const link = /<hotlink>\s*([^<]*?)\s*<\/hotlink>/.exec(xml)?.[1]
	if (!link) throw new Error(`Postimages: ${response.status} ${xml.slice(0, 160) || 'empty reply'} (${Math.round(base64.length / 1024)} KB sent)`)
	return link
}

export async function pickImage(postimagesKey?: string, shrink = false): Promise<string | undefined> {
	// The native module behind Discord's own photo picker; Discord's JS wrapper isn't loaded until it is used.
	const manager: any = NativeModules.ImagePickerManager
	if (!manager?.launchImageLibrary) return void Alert.alert('No image picker', "Could not find the phone's photo picker. Use an image link instead.")

	try {
		const result: any = await new Promise(done =>
			manager.launchImageLibrary({
					// The same options Discord itself passes; the native side crashes if some are missing.
					mediaType: 'photo',
					videoQuality: 'high',
					// Left alone so an animation survives. A second try after a failed upload shrinks the picture instead.
					quality: shrink ? 0.9 : 1,
					maxWidth: shrink ? 2048 : 0,
					maxHeight: shrink ? 2048 : 0,
					includeBase64: false,
					cameraType: 'back',
					selectionLimit: 1,
					saveToPhotos: false,
					durationLimit: 0,
					includeExtra: false,
					presentationStyle: 'pageSheet',
					selection: [],
					useNewIOSPicker: true,
					forceGetContent: false,
					enableAndroidPhotoPicker: false,
				}, done),
		)
		if (result?.errorCode || result?.errorMessage) throw new Error(result.errorMessage ?? result.errorCode)
		const asset = result?.assets?.[0] ?? result
		const uri: string | undefined = asset?.uri ?? asset?.path
		if (!uri || result?.didCancel || result?.cancelled) return

		toast('Uploading...')
		const name = asset.fileName ?? asset.name ?? 'image.jpg'
		// catbox sometimes answers with an empty reply (HTTP 200, no link), and with a big file it can store an empty file
		// behind a good link, so a link only counts once it has a size. Try a few times before giving up.
		let text = ''
		let last = ''
		for (let attempt = 0; attempt < 3 && !text; attempt++) {
			if (attempt) await new Promise(done => setTimeout(done, 1500))
			const form = new FormData()
			form.append('reqtype', 'fileupload')
			form.append('fileToUpload', { uri, name, type: asset.type ?? asset.mimeType ?? 'image/jpeg' } as any)
			const response = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: form })
			const link = (await response.text()).trim()
			last = `${response.status} ${link.slice(0, 80)}`
			if (!/^https?:\/\//.test(link)) continue
			const head = await fetch(link, { method: 'HEAD' }).catch(() => undefined)
			last += ` -> ${head?.status} ${head?.headers.get('content-length')} bytes`
			if (Number(head?.headers.get('content-length') ?? 1) > 0) text = link
		}
		// catbox stored an empty file, so the file goes to Postimages when a key is set.
		// A still picture goes there only after the second, shrunk pick: Postimages keeps the full size, and a
		// 12 MB original would take minutes to load as a background.
		const keepsSize = /gif|webp/i.test(`${asset.type} ${name}`)
		if (!text && postimagesKey && (shrink || keepsSize)) {
			try {
				text = await uploadToPostimages({ uri, name, type: asset.type ?? asset.mimeType ?? 'image/jpeg' }, postimagesKey)
			} catch (e: any) {
				last += `\n${e?.message ?? e}`
			}
		}
		if (!text && !shrink && !keepsSize) {
			Alert.alert('Too big to upload', 'The upload came back empty. Pick the same image again and it will be shrunk.')
			return pickImage(postimagesKey, true)
		}
		if (!text) throw new Error(`catbox.moe sent an empty reply three times. Try again in a minute.\n\nPicked: ${asset.fileSize ?? '?'} bytes, ${asset.width}x${asset.height}, ${asset.type}, ${String(uri).slice(0, 40)}\nLast reply: ${last}`)
		return text
	} catch (e: any) {
		Alert.alert('Upload failed', String(e?.message ?? e))
	}
}
