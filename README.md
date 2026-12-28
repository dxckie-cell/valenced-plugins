# dxckie-cell plugins for Valenced

Twenty Valenced plugins in one repository.

## Install

Add this repository in Valenced's plugin repository settings:

https://dxckie-cell.github.io/valenced-plugins

Then install the plugins you want and reload Valenced.

## Plugins

| Plugin | ID | What it does |
|---|---|---|
| BetterInvites | `dxckie.better-invites` | See invite expiry, view the inviter's profile and preview servers before joining. Long-press a message with an invite link and tap **Invite info**. |
| CopyStatus | `dxckie.copystatus` | Long-press a user's custom status on their profile to select and copy the text. |
| Show Images Link | `dxckie.image-link` | Keeps the link text visible when a message is just a linked image or gif. |
| HideMessages | `dxckie.hide-messages` | Temporarily hide messages until you restart. |
| Override User Avatars | `dxckie.override-user-avatars` | Set a custom profile picture for any Discord user. |
| Override User Banners | `dxckie.override-user-banners` | Set a custom profile banner for any Discord user. |
| Override User Nameplates   | `dxckie.override-user-nameplates`   | Set a custom nameplate image for any Discord user, only on your device. Long-press menu on a profile has an "Override Nameplate" row. Based on mlembar by mlemception. |
| Override Server Appearance | `dxckie.override-server-appearance` | Set a custom icon and banner for any Discord server, only on your device. |
| Counters+ | `dxckie.counters-plus` | Shows your server count and how many friends are online at the top of the server list. Port of Counters by mlemception, updated for Discord 358.15. |
| Playback Speed+ | `dxckie.playback-speed-plus` | Adds a speed button (0.25x to 2x) to full-screen videos, with a default speed in settings. Port of Playback Speed by mlemception, updated for Discord 358.15. |
| Discord Editor | `dxckie.discord-editor` | Change the official Discord account's name, picture, banner, name color and bot badge. |
| Clyde Editor | `dxckie.clyde-editor` | Change Clyde's name, picture, banner, name color and bot badge. |
| Local Pins | `dxckie.local-pins` | Pin messages locally and browse them in a channel's Pins tab. |
| Read All+ | `dxckie.read-all-plus` | Adds an eye button to the guild bar that marks unread servers and DMs as read, with per-server and per-DM exclusions. |
| Profile Spoof | `dxckie.profile-spoof` | Adds Early Supporter, HypeSquad Events, Moderator Programs Alumni, Partnered Server Owner, Bug Hunter, Golden Bug Hunter, Early Verified Bot Developer, Discord Staff, Gifting and Server Boosting badges to your own profile, only on your device. Hide, show or move them (Go Left / Go Right) from the long-press menu in Edit Profile. Also changes your own username, display name and Member Since date (set in the plugin settings). |
| Spotify Preview | `dxckie.spotify-preview` | Tap a Spotify track, album, playlist or episode link to preview 30 seconds of it in a bottom sheet instead of leaving Discord. Port of fres's Vendetta plugin. |
| BioEmojiContext | `dxckie.bio-emoji-context` | Tap a custom emoji in someone's profile bio to open Discord's emoji sheet, like tapping one in chat. Plugins that add to that sheet, such as Expression Utils, show their buttons here too. |
| Chat Buttons+ | `dxckie.chat-buttons-plus` | Puts the chat bar buttons in one menu. Port of Chat Buttons by mlemception, updated for Discord 358.15. |
| Klipy Gif Fix | `dxckie.klipy-gif-fix` | Saves and shares Klipy GIFs as `.gif` instead of `.mp4`. Works out of the box, with no setup or API key needed. Port of dxckie-cell's Vendetta plugin Klipy Gif Fix, inspired by Tenor Gif Fix by nexpid. |
| Giphy Gif Fix | `dxckie.giphy-gif-fix` | Saves and shares Giphy GIFs as `.gif` instead of `.mp4`. Works out of the box, with no API key. Inspired by Tenor Gif Fix by nexpid. |
| Webhook Builder+ | `dxckie.webhook-builder-plus` | Makes and sends webhook messages with embeds, link buttons and polls. Port of Webhook Builder by MarkLong0467, updated for Discord 358.15. |
| UwUify | `dxckie.uwuify` | UwUifies the messages you send. Turn it on or off with `/uwuify`. Needs Coco's Command Lib. Based on the UwUify plugin for Vencord by ECHO. |
| Tsundereify | `dxckie.tsundereify` | Makes the messages you send sound tsundere, in a way that fits what you wrote: it replies in your own voice to hi, thanks, sorry, love, bye and more, and picks phrases to match your mood and the kind of question. Turn it on or off with `/tsundereify`. Needs Coco's Command Lib. |
| Backgrounds                | `dxckie.theme-backgrounds`          | Put your own image behind Discord and keep your current theme. Crop, zoom, dim and blur it, with a live preview in settings. |
| Pastelize | `dxckie.pastelize` | Gives names without a role color a pastel color picked from the user ID. Port of Cynosphere's Vendetta plugin Pastelize, using the fixed copy from EKSIF. |
| NoMosaic | `dxckie.no-mosaic` | Shows message images and videos one under another instead of in a grid. Port of the NoMosaic plugin from Vencord and Equicord. |
| Questify+ | `dxckie.questify-plus` | Browse Discord quests, track progress, and auto-complete supported quests from their menus. Based on Questify by Wolfie. |
| Plugins Tree | `dxckie.plugins-tree` | Lists your installed plugins grouped by the repository they were installed from, with search. Adds a Plugins Tree row under Plugins in Settings. |
| Mahiro Oyama | `dxckie.mahiro-oyama` | Mahiro Oyama, a Shimeji pet that lives on top of Discord. She walks, dashes, sits, climbs the screen edges and ceiling and falls. Tap her to jump, drag to carry, flick to throw. Native plugin built like Capri Pet. |
| Kazum Kiryu Facecam | `dxckie.kiryu-facecam` | Kazum Kiryu sits on your chat while you type: he looks left and right as you type, nods when you send, and flies in with the keyboard. Port of nexpid's Revenge plugin Kazum Kiryu Facecam. |
| Always Animate+ | `dxckie.always-animate` | Keeps animated avatars, decorations, server icons, banners, emoji, stickers, GIFs and nameplates playing. Trimmed port of MarkLong0467's Always Animate. |

## Development

```sh
bun install
bun run package
bun run serve
```

Add the repository URL printed by the server to Valenced on your device. The device must be able to reach your computer.

```sh
bun run lint:types
bunx biome check plugins themes scripts
```

## Releasing

Bump `version` in a plugin's `plugins/<name>/manifest.json` and push to `main`. The Release workflow builds the plugin, publishes it to the `gh-pages` pool and redeploys the repository index.

Licensed under GPL-3.0.
