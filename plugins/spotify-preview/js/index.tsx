/*
 * Port of fres621's SpotifyPreview (Vendetta, CC0): https://github.com/fres621/vendetta-plugins
 *
 * Tapping an open.spotify.com link opens a bottom sheet with Spotify's embedded player
 * (30 second previews) instead of leaving the app.
 */

import { ActionSheetActionCreators } from '@valenced/discord/actions'
import { Tokens } from '@valenced/discord/common/tokens'
import { Design } from '@valenced/discord/design'
import { Stores } from '@valenced/discord/flux'
import { BottomSheet } from '@valenced/externals/gorhom'
import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { Linking, ScrollView } from 'react-native'
import { insteadSafe as instead } from '../../../shared/patch'
import { findWebView, isComponent } from '../../../shared/webview'
import type { DiscordModules } from '@valenced/discord/types'
import type { LookupState, WebViewComponent } from '../../../shared/webview'
import type { ComponentType } from 'react'

const { ActionSheet } = Design

const SpotifyOrigin = 'https://open.spotify.com/'
const SupportedTypes = ['track', 'playlist', 'episode', 'album']

type ThemeStore = DiscordModules.Flux.Store<{ theme: string }>

interface LinkClickHandler {
	handleClick(args: { href?: string }): unknown
}

/** Albums and playlists render a tracklist, which needs more room (and its own scrolling). */
const isList = (type: string) => type === 'playlist' || type === 'album'

/**
 * Spotify's embed shows a "Listen to these tracks & millions more on Spotify / Get Spotify" panel once you press play.
 * This finds its button by text and closes the panel, or hides the button if the panel has no close button.
 */
const HideUpsellScript = `(function () {
	if (window.__spotifyPreviewClean) return;
	window.__spotifyPreviewClean = true;
	var done = new WeakSet();
	function text(el) { return (el.textContent || '').replace(/\\s+/g, ' ').trim(); }
	function dismiss(button) {
		var el = button;
		for (var i = 0; el && el !== document.body && i < 10; i++, el = el.parentElement) {
			var close = el.querySelector('[aria-label*="lose" i],[data-testid*="close" i],[title*="lose" i]');
			if (close && close !== button && !button.contains(close)) { close.click(); return true; }
		}
		return false;
	}
	function scan() {
		var els = document.querySelectorAll('a,button,[role="button"]');
		for (var i = 0; i < els.length; i++) {
			var el = els[i];
			if (done.has(el) || !/^get spotify$/i.test(text(el))) continue;
			done.add(el);
			if (!dismiss(el)) el.style.setProperty('display', 'none', 'important');
		}
	}
	new MutationObserver(scan).observe(document, { childList: true, subtree: true });
	scan();
})();
true;`

function PreviewSheet({
	WebView,
	href,
	type,
}: {
	WebView: WebViewComponent
	href: string
	type: string
}) {
	const { colors, internal } = Tokens.default
	const backgroundColor = colors.MODAL_BACKGROUND
		? internal.resolveSemanticColor(
				(Stores.ThemeStore as ThemeStore).theme,
				colors.MODAL_BACKGROUND,
			)
		: 'transparent'

	const Scroll = (
		isComponent(BottomSheet?.BottomSheetScrollView)
			? BottomSheet.BottomSheetScrollView
			: ScrollView
	) as ComponentType<{ contentContainerStyle?: unknown; children?: unknown }>

	const list = isList(type)
	const embed = (
		<WebView
			injectedJavaScript={HideUpsellScript}
			source={{
				uri: href.replace(SpotifyOrigin, `${SpotifyOrigin}embed/`),
			}}
			style={{
				marginTop: 20,
				// A track has nothing to scroll, so the sheet's bottom padding goes on the embed instead of a ScrollView.
				marginBottom: list ? 0 : 100,
				backgroundColor,
				height: list ? 352 : 152,
				width: '100%',
			}}
			nestedScrollEnabled={list}
			scrollEnabled={list}
			bounces={list}
			overScrollMode={list ? undefined : 'never'}
		/>
	)

	return (
		<ActionSheet>
			{list ? (
				<Scroll contentContainerStyle={{ marginBottom: 100 }}>
					{embed}
				</Scroll>
			) : (
				embed
			)}
		</ActionSheet>
	)
}

export default plugin({
	start({ cleanup, plugin }) {
		const state: LookupState = { loose: 0 }
		let WebView: WebViewComponent | undefined
		let lastOpened = 0

		/**
		 * Opens the preview sheet if `href` is a supported Spotify link.
		 * @returns Whether the link was handled, `false` means Discord should open it as usual.
		 */
		function openPreview(href: unknown): boolean {
			if (typeof href !== 'string' || !href.startsWith(SpotifyOrigin))
				return false

			const type = href.split('/')[3]
			if (!SupportedTypes.includes(type)) return false

			if (!WebView) {
				try {
					WebView = findWebView(state)
				} catch (e) {
					plugin.reportError(e)
				}
			}
			if (!WebView) return false

			// The same press can reach both hooks below, only open one sheet
			const now = Date.now()
			if (now - lastOpened < 1000) return true
			lastOpened = now

			const Player = WebView
			ActionSheetActionCreators.openLazy(
				Promise.resolve({
					default: () => (
						<PreviewSheet
							WebView={Player}
							href={href}
							type={type}
						/>
					),
				}),
				'SpotifyPreview',
				{},
			)

			return true
		}

		// Discord's link press handler
		cleanup(
			getModules(withProps<LinkClickHandler>('handleClick'), module => {
				cleanup(
					instead(
						module,
						'handleClick',
						function (args, handleClick) {
							if (openPreview(args[0]?.href)) return
							return Reflect.apply(handleClick, this, args)
						},
					),
				)
			}),
		)

		// Fallback: whichever way Discord decides to open a link, it ends up here
		try {
			cleanup(
				instead(Linking, 'openURL', (args, openURL) => {
					if (openPreview(args[0])) return Promise.resolve(true)
					return Reflect.apply(openURL, Linking, args)
				}),
			)
		} catch (e) {
			plugin.reportError(e)
		}
	},
})
