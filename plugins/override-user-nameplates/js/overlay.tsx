import { lookupModule } from '@valenced/modules/finders'
import { withName } from '@valenced/modules/finders/filters'
import { Image, View } from 'react-native'

const REACH = 0.7 // share of the row, from the right, the image covers
const STRENGTH = 0.55 // opacity at the right edge

// The mask fades the image in from the left. Without it the image is drawn flat.
let Gradient: any
let Mask: any
const maskParts = () => {
	if (!Gradient) [Gradient] = lookupModule(withName<any>('LinearGradient'))
	if (!Mask) [Mask] = lookupModule(withName<any>('MaskedView'))
	return Gradient && Mask
		? { G: Gradient, M: Mask.default ?? Mask }
		: undefined
}

// The image, faded in from the left and covering the right part of a box `width` wide.
// Used over each member row and in the settings preview, so both look the same.
export function Overlay({ url, width }: { url: string; width: number }) {
	if (width <= 0) return null

	const full = width * REACH
	const parts = maskParts()
	const image = (
		<Image
			source={{ uri: url }}
			style={{ width: full, height: '100%' }}
			resizeMode="cover"
		/>
	)

	return (
		// The wrapper blocks touches, since the mask view does not always pass `pointerEvents` on.
		<View
			pointerEvents="none"
			style={{
				position: 'absolute',
				top: 0,
				bottom: 0,
				left: width - full,
				width: full,
				opacity: STRENGTH,
			}}
		>
			{parts ? (
				<parts.M
					style={{ flex: 1 }}
					maskElement={
						<parts.G
							colors={['rgba(0,0,0,0)', 'rgba(0,0,0,1)']}
							start={{ x: 0, y: 0 }}
							end={{ x: 1, y: 0 }}
							style={{ flex: 1 }}
						/>
					}
				>
					{image}
				</parts.M>
			) : (
				image
			)}
		</View>
	)
}
