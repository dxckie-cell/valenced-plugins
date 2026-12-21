import { Alert, NativeModules } from 'react-native'
import { postToCatbox } from './catbox'
import type { Progress } from './catbox'

/** Lets the user pick a photo with Discord's own image picker, uploads it to catbox.moe and returns the link, plus the local file for a retry. */
export async function pickImage(
	progress: Progress = () => {},
): Promise<
	| { url: string; file: { uri: string; name: string; type: string } }
	| undefined
> {
	// The native module behind Discord's own photo picker; Discord's JS wrapper isn't loaded until it is used.
	const manager: any = NativeModules.ImagePickerManager
	if (!manager?.launchImageLibrary)
		return void Alert.alert(
			'No image picker',
			"Could not find the phone's photo picker. Use an image link instead.",
		)

	try {
		const result: any = await new Promise(done =>
			manager.launchImageLibrary(
				{
					// The same options Discord itself passes; the native side crashes if some are missing.
					mediaType: 'photo',
					videoQuality: 'high',
					quality: 1,
					maxWidth: 0,
					maxHeight: 0,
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
				},
				done,
			),
		)
		if (result?.errorCode || result?.errorMessage)
			throw new Error(result.errorMessage ?? result.errorCode)
		const asset = result?.assets?.[0] ?? result
		const uri: string | undefined = asset?.uri ?? asset?.path
		if (!uri || result?.didCancel || result?.cancelled) return

		progress('Uploading to catbox.moe', 0.5)
		const file = {
			uri,
			name: asset.fileName ?? asset.name ?? 'image.jpg',
			type: asset.type ?? asset.mimeType ?? 'image/jpeg',
		}
		const form = new FormData()
		form.append('reqtype', 'fileupload')
		form.append('fileToUpload', file as any)
		return { url: await postToCatbox(form), file }
	} catch (e: any) {
		Alert.alert('Upload failed', String(e?.message ?? e))
	}
}
