/**
 * Whether the image at a link is an animated WebP. The link ends in nothing reliable, so the start of the file says:
 * a WebP with the animation flag set (bit 2 of the byte at 20, in the VP8X header).
 * A server that ignores the range sends the whole file, which is still read only at its start.
 */
export async function isAnimatedWebp(url: string): Promise<boolean> {
	try {
		const res = await fetch(url, { headers: { Range: 'bytes=0-31' } })
		const b = new Uint8Array(await res.arrayBuffer())
		const at = (i: number, text: string) =>
			[...text].every((c, k) => b[i + k] === c.charCodeAt(0))
		return at(0, 'RIFF') && at(8, 'WEBPVP8X') && ((b[20] ?? 0) & 2) !== 0
	} catch {
		return false
	}
}
