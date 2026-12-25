(function () {
/* SPDX-License-Identifier: GPL-3.0-or-later
 * Always Animate. Implementation: fluttershy_simper67 (Always Animate for Valenced 1.0.0-beta16). GIF, "Reduce motion",
 * pause and "Refresh pictures" additions: MarkLong0467. Inspired by Vencord AlwaysAnimate (Vendicated and contributors).
 * Trimmed for dxckie-cell/valenced-plugins: no diagnostics or legacy settings. Native part: ../source/android.
 */
  'use strict';
  var defaults = { images: true, emojis: true, stickers: true, cosmetics: true, gifs: true, motion: true, pauseSeconds: 0, pauseScroll: false };
  var IMAGE_GROUPS = ['avatars', 'decorations', 'serverIcons', 'banners'];
  var PAUSE_CHOICES = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5];
  // Settings sections: [title, [key, label, detail]...]
  var SECTIONS = [
    ['Profiles', [
      ['avatars', 'Avatars', 'Profile pictures everywhere'],
      ['decorations', 'Avatar decorations', 'Frames around profile pictures'],
      ['banners', 'Banners', 'Profile and server banners'],
      ['nameplates', 'Nameplates', 'Behind names in member and DM lists'],
      ['roles', 'Gradient roles', 'Gradient role colours, where supported']
    ]],
    ['Servers and chat', [
      ['serverIcons', 'Server icons', 'In the server list'],
      ['emojis', 'Emoji', 'In chat and custom statuses'],
      ['stickers', 'Stickers', 'Keep looping in chat'],
      ['gifs', 'GIFs', 'Play without tapping'],
      ['motion', 'Ignore \u201cReduce motion\u201d', 'Animate even when Reduce motion is on']
    ]]
  ];

  var storage;
  var retryNativeBridges;
  var retryNativeImage;
  var IMAGE_METHODS = [
    'getUserAvatarURL', 'getGuildMemberAvatarURL', 'getGuildIconURL',
    'getGuildBannerURL', 'getUserBannerURL', 'getAvatarURL', 'getBannerURL',
    'getGuildMemberAvatarURLSimple', 'getAvatarDecorationURL'
  ];
  var MEDIA_NAME = /avatar|emoji|guildicon|servericon|guildbanner|profilebanner|userbanner|nameplate|rolegradient|gradientrole/i;
  var YES_FLAGS = ['animate', 'canAnimate', 'shouldAnimate', 'animateEmoji',
    'animateAvatar', 'animateGradient', 'isAnimationEnabled'];
  var NO_FLAGS = ['disableAnimation', 'disableAnimations', 'forceStatic'];

  function enabled(key) {
    var saved = storage && storage.cache;
    return !saved || saved[key] !== false;
  }
  // Whether any kind of picture (avatars, decorations, server icons, banners) is animated.
  function anyImage() {
    for (var i = 0; i < IMAGE_GROUPS.length; i++) if (enabled(IMAGE_GROUPS[i])) return true;
    return false;
  }
  function pauseSeconds() {
    var value = storage && storage.cache && storage.cache.pauseSeconds;
    return typeof value === 'number' && value > 0 ? Math.min(value, 5) : 0;
  }

  // Which switch a Discord picture address belongs to, or '' for any other address.
  var CDN = /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\//i;
  function urlGroup(url) {
    if (typeof url !== 'string' || !CDN.test(url)) return '';
    if (/\/(?:avatar-decoration-presets|media\/v1\/collectibles-shop)\//i.test(url)) return 'decorations';
    if (/^https:\/\/[^/]+\/(?:avatars\/|guilds\/[^/]+\/users\/[^/]+\/avatars\/)/i.test(url)) return 'avatars';
    if (/^https:\/\/[^/]+\/icons\//i.test(url)) return 'serverIcons';
    if (/^https:\/\/[^/]+\/(?:banners\/|guilds\/[^/]+\/users\/[^/]+\/banners\/)/i.test(url)) return 'banners';
    return '';
  }

  function animatedDecorationURL(url) {
    if (typeof url !== 'string' || !/^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\//i.test(url)) return url;
    if (/\/media\/v1\/collectibles-shop\/\d+\/(?:[a-z0-9_-]+\/)*static(?:[?#]|$)/i.test(url)) {
      // A profile frame piece (collectibles-shop/<sku>/<layer>/static?width=..&height=..) only exists as that picture:
      // Discord measures it before drawing it, and there is no /animated one, so the piece vanished. It is left as it
      // is; one that is itself animated plays anyway, because animated pictures are turned on (setFastImageApngEnabled).
      if (/[?&]width=\d/i.test(url) && /[?&]height=\d/i.test(url)) return url;
      return url.replace(/\/static(?=[?#]|$)/i, '/animated');
    }
    if (!/\/avatar-decoration-presets\/[a-z0-9_]+\.png(?:[?#]|$)/i.test(url)) return url;
    var result = url.replace(/([?&])format=[^&#]*(?=&|#|$)/gi, '$1')
      .replace(/\?&/g, '?').replace(/&&+/g, '&').replace(/[?&](?=#|$)/g, '');
    if (/[?&]passthrough=/i.test(result)) return result.replace(/([?&]passthrough=)[^&#]*/i, '$1true');
    var hash = result.indexOf('#'), fragment = hash < 0 ? '' : result.slice(hash);
    if (hash >= 0) result = result.slice(0, hash);
    return result + (result.indexOf('?') >= 0 ? '&' : '?') + 'passthrough=true' + fragment;
  }

  // Only Discord CDN resources with an animated a_ hash are eligible.
  // Never guess that a static avatar, external image or attachment has a GIF.
  function animatedURL(url) {
    if (typeof url !== 'string') return url;
    var kind = urlGroup(url);
    if (!kind || !enabled(kind)) return url;
    var decoration = animatedDecorationURL(url);
    if (decoration !== url) return decoration;
    if (!/^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/(?:avatars\/|icons\/|banners\/|guilds\/[^/]+\/users\/[^/]+\/(?:avatars|banners)\/)/i.test(url)) return url;
    var result = url.replace(/(\/a_[a-z0-9_]+)\.(?:png|webp|avif|jpe?g)(?=[?#]|$)/i, '$1.gif');
    // A CDN format override can still request a static response from a .gif URL.
    if (/\/a_[a-z0-9_]+\.gif(?:[?#]|$)/i.test(result)) {
      result = result.replace(/([?&])(?:format=(?:webp|png|avif|jpe?g)|animated=false)(?=&|#|$)/gi, '$1')
        .replace(/\?&/g, '?').replace(/&&+/g, '&').replace(/[?&](?=#|$)/g, '');
    }
    return result;
  }

  // The opposite of animatedURL, for pictures that must stay still.
  function stillURL(url) {
    if (typeof url !== 'string' || !/^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\//i.test(url)) return url;
    return url.replace(/(\/a_[a-z0-9_]+)\.gif(?=[?#]|$)/i, '$1.png')
      .replace(/([?&]animated=)true(?=&|#|$)/gi, '$1false')
      .replace(/([?&]passthrough=)true(?=&|#|$)/gi, '$1false')
      .replace(/(\/media\/v1\/collectibles-shop\/\d+\/(?:[a-z0-9_-]+\/)*)animated(?=[?#]|$)/i, '$1static');
  }

  function mapSource(value, convert) {
    convert = convert || animatedURL;
    if (typeof value === 'string') return convert(value);
    if (Array.isArray(value)) {
      var next = value.map(function (x) { return mapSource(x, convert); });
      return next.some(function (x, i) { return x !== value[i]; }) ? next : value;
    }
    if (value && typeof value === 'object' && typeof value.uri === 'string') {
      var uri = convert(value.uri);
      if (uri !== value.uri) return Object.assign({}, value, { uri: uri });
    }
    return value;
  }

  function typeName(type) {
    if (!type || typeof type === 'string') return '';
    return type.displayName || (type.type && (type.type.displayName || type.type.name)) ||
      (type.render && (type.render.displayName || type.render.name)) || type.name || '';
  }

  // What a component type is (a media component or not) is worked out once per type, not once per element:
  // this function runs for every React element the whole app creates.
  var SOURCE_KEYS = ['source', 'src', 'uri', 'avatarURL', 'iconURL', 'bannerURL', 'bannerSource'];
  var NOT_MEDIA = { named: false, group: '' };
  var NO_TOUCH = { pointerEvents: 'none' };
  var typeInfo = typeof WeakMap === 'function' ? new WeakMap() : null;
  function mediaInfo(type) {
    if (!type || typeof type === 'string') return NOT_MEDIA;
    var info = typeInfo && typeInfo.get(type);
    if (info) return info;
    var name = typeName(type);
    // A row with a nameplate behind it (UserNameplateRow in the member list) hands its other props to the card it is drawn
    // on: an extra prop there changes the card, so rows are left alone. The nameplate inside is changed instead.
    var named = MEDIA_NAME.test(name) && !/nameplate.*row/i.test(name);
    info = { named: named, group: !named ? '' : /emoji/i.test(name) ? 'emojis' : /nameplate/i.test(name) ? 'nameplates' :
      /gradient/i.test(name) ? 'roles' : /decoration/i.test(name) ? 'decorations' : /guildicon|servericon/i.test(name) ? 'serverIcons' :
      /banner/i.test(name) ? 'banners' : 'avatars',
      image: named && !/emoji|nameplate|gradient/i.test(name),
      plate: /^nameplate(inner)?$/i.test(name) };
    if (typeInfo && (typeof type === 'function' || typeof type === 'object')) { try { typeInfo.set(type, info); } catch (_) {} }
    return info;
  }

  // react-native-svg's Android image crashes the app on an animated picture (Fresco hands it a null bitmap).
  // Discord draws avatars with a cutout through it and keeps those still; so must this plugin.
  function svgImageProps(type, props) {
    var next = props;
    (type === 'RNSVGImage' ? ['src'] : ['href', 'xlinkHref']).forEach(function (key) {
      var value = props[key];
      if (!value || typeof value !== 'object') return; // a string href can be a link, not a picture
      var still = mapSource(value, stillURL);
      if (still === value) return;
      if (next === props) next = Object.assign({}, props);
      next[key] = still;
    });
    return next;
  }

  // The native cutout for an avatar whose cutout is only described the old way, or null when it already has one, has a
  // border or a tint (the native clip draws neither), or its size is unknown. `sizes` is Discord's CutoutableAvatarImage
  // module: AVATAR_SIZE_MAP, CutoutDirection and CutoutType.
  function nativeCutouts(props, sizes) {
    var cutout = props.cutout;
    if (!cutout || typeof cutout !== 'object' || cutout.nativeCutouts != null || cutout.border != null) return null;
    var size = sizes.AVATAR_SIZE_MAP && sizes.AVATAR_SIZE_MAP[props.size];
    if (typeof size !== 'number' || !(size > 0)) return null;
    var RN = valenced.react && valenced.react.ReactNative;
    var flatten = RN && RN.StyleSheet && RN.StyleSheet.flatten;
    var style = flatten ? flatten(props.style) : null;
    if (style && style.tintColor != null) return null;
    var direction = sizes.CutoutDirection || {}, type = sizes.CutoutType || {};
    var radius = cutout.radius != null ? cutout.radius : size / 2;
    var inset = cutout.inset != null ? cutout.inset : 0;
    var circular = (cutout.imageType != null ? cutout.imageType : type.CIRCULAR) === type.CIRCULAR;
    if (typeof radius !== 'number' || typeof inset !== 'number') return null;
    var x = size - inset, y = circular ? size / 2 : size;
    if (cutout.direction === direction.BOTTOM_RIGHT) { x = size - radius - inset; y = x; }
    else if (cutout.direction === direction.BOTTOM_LEFT) { x = radius + inset; y = size - radius - inset; }
    // The native clip takes the top left corner of the circle and its width.
    return [{ shape: 'circle', x: x - radius, y: y - radius, size: 2 * radius }];
  }

  function mediaProps(type, props) {
    if (!props || typeof props !== 'object') return props;
    if (type === 'RNSVGImage' || props.href !== undefined || props.xlinkHref !== undefined) return svgImageProps(type, props);
    if (props.hidden === true || props.visible === false || props.isHidden === true) return props;
    var info = mediaInfo(type);
    // Native Image/FastImage components can have anonymous or minified names.
    // The URL itself is sufficient to identify an animated Discord asset.
    var sourceKeys = SOURCE_KEYS;
    var named = info.named;
    if (!named) {
      var hasSource = false;
      for (var s = 0; s < sourceKeys.length; s++) { if (props[sourceKeys[s]] !== undefined) { hasSource = true; break; } }
      if (!hasSource) return props;
      if (!anyImage()) return props;
      var imageProps = props;
      sourceKeys.forEach(function (key) {
        var mapped = mapSource(props[key]);
        if (mapped !== props[key]) {
          if (imageProps === props) imageProps = Object.assign({}, props);
          imageProps[key] = mapped;
        }
      });
      return imageProps;
    }
    var group = info.group;
    if (!enabled(group)) return props;
    var next = props;
    function set(key, value) {
      if (next[key] === value) return;
      if (next === props) next = Object.assign({}, props);
      next[key] = value;
    }
    // These components default to false when the caller omits animate.
    // Merely changing existing boolean props never reached that default.
    set('animate', true);
    YES_FLAGS.forEach(function (key) {
      if (typeof props[key] === 'boolean') set(key, true);
    });
    NO_FLAGS.forEach(function (key) {
      if (typeof props[key] === 'boolean') set(key, false);
    });
    if ((group === 'nameplates' || group === 'roles') && typeof props.loop === 'boolean') set('loop', true);
    // An animated nameplate is drawn by a native picture player that takes the touches of the row it is the background
    // of (the member list), which Discord's still one does not: it only shows, so touches go through it.
    if (info.plate && props.nameplate && !(Array.isArray(props.style) && props.style[1] === NO_TOUCH)) {
      set('style', [props.style, NO_TOUCH]);
    }
    if (info.image) {
      sourceKeys.forEach(function (key) {
        if (props[key] !== undefined) set(key, mapSource(props[key]));
      });
    }
    return next;
  }

  // The Android part (source/android/AnimationPause.java) does the pausing. Calls to it never throw: without it they do nothing.
  function callNative(name, args) {
    try {
      var result = valenced.modules.native.callNativeMethod(name, args);
      if (result && typeof result.catch === 'function') result.catch(function () {});
    } catch (_) {}
  }
  function sendScroll(on) { callNative('marklong.alwaysanimate.scroll', [!!on]); }

  // Makes the screens that are already drawn draw their pictures again (server list, profile pictures...).
  function refreshPictures() {
    try {
      var stores = valenced.discord.flux.Stores;
      ['GuildStore', 'GuildMemberStore', 'UserStore', 'MessageStore', 'AccessibilityStore'].forEach(function (name) {
        var store = stores && stores[name];
        if (store && typeof store.emitChange === 'function') { store.emitChange(); }
      });
    } catch (_) {}
  }

  function SettingsComponent() {
    var React = valenced.react.React;
    var h = React.createElement;
    var RN = valenced.react.ReactNative;
    var Design = valenced.discord.design.Design;
    var redraw = React.useState(0)[1];
    var refreshed = React.useState(false);
    var keys = [];
    SECTIONS.forEach(function (section) { section[1].forEach(function (f) { keys.push(f[0]); }); });
    var count = keys.filter(enabled).length;
    function save(patch) {
      storage.set(patch);
      if (IMAGE_GROUPS.some(function (key) { return key in patch; }) && retryNativeImage) retryNativeImage();
      if ('pauseScroll' in patch) sendScroll(patch.pauseScroll);
      redraw(function (n) { return n + 1; });
    }
    function toggle(key, label, detail, value) {
      return h(Design.TableSwitchRow, { key: key, label: label, subLabel: detail, value: value,
        onValueChange: function (next) { var patch = {}; patch[key] = next; save(patch); } });
    }
    var seconds = pauseSeconds();
    function choice(value) {
      return h(Design.Button, { key: 'pause-' + value, text: value ? value + ' s' : 'Off', size: 'sm',
        variant: seconds === value ? 'primary' : 'secondary', onPress: function () { save({ pauseSeconds: value }); } });
    }
    return h(RN.ScrollView, { contentContainerStyle: { padding: 16, paddingBottom: 48, gap: 20 } },
      h(Design.TableRowGroup, { title: count + ' of ' + keys.length + ' animating' },
        h(Design.TableSwitchRow, { label: 'Animate everything', subLabel: 'Turn every switch below on or off',
          value: count === keys.length, onValueChange: function (next) {
            var patch = {}; keys.forEach(function (key) { patch[key] = next; }); save(patch);
          } })),
      SECTIONS.map(function (section) {
        return h(Design.TableRowGroup, { key: section[0], title: section[0] },
          section[1].map(function (f) { return toggle(f[0], f[1], f[2], enabled(f[0])); }));
      }),
      h(Design.TableRowGroup, { title: 'Performance' },
        toggle('pauseScroll', 'Pause while scrolling', 'Smoother scrolling in chats and lists',
          !!(storage && storage.cache && storage.cache.pauseScroll)),
        h(RN.View, { style: { padding: 16, gap: 8 } },
          h(Design.Text, { variant: 'body-md/semibold' }, 'Pause when switching screens'),
          h(Design.Text, { variant: 'body-sm/normal', color: 'text-muted' },
            'Freezes animations briefly so chats and servers open faster'),
          h(RN.View, { style: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } }, PAUSE_CHOICES.map(choice)))),
      h(Design.TableRowGroup, { title: 'Something still frozen?' },
        h(Design.TableRow, { label: 'Refresh pictures',
          subLabel: refreshed[0] ? 'Done. Reopen the chat if it is still frozen.' : 'Redraw pictures already on screen',
          onPress: function () { refreshPictures(); refreshed[1](true); } })));
  }

  return { default: plugin({
    jsonStorage: { load: true, default: defaults },
    init: function (api) {
      storage = api.jsonStorage;
      if (api.plugin && api.plugin.startedLate) api.plugin.requireReload();
      var active = true;
      api.cleanup(function () { active = false; });
      var finders = valenced.modules.finders;
      var filters = finders.filters;
      var patcher = valenced.patcher;
      function report(error) { if (api.plugin && api.plugin.reportError) api.plugin.reportError(error); }
      var hooked = new WeakMap();
      var rowHooked = new WeakSet();
      var emojiStore;
      function hook(target, key, kind, callback) {
        if (!target || typeof target[key] !== 'function') return;
        var keys = hooked.get(target);
        if (!keys) { keys = new Set(); hooked.set(target, keys); }
        if (keys.has(key)) return;
        try {
          api.cleanup(patcher[kind](target, key, callback));
          keys.add(key);
          return true;
        } catch (error) {
          report(error);
          return false;
        }
      }
      var imageManager, imageManagerDesired, sendingImageFlag = false;
      var imageManagers = new WeakSet();
      function connectImageManager(mod) {
        if (!active || !mod || typeof mod.setFastImageApngEnabled !== 'function') return;
        imageManager = mod;
        if (!imageManagers.has(mod)) {
          imageManagers.add(mod);
          hook(mod, 'setFastImageApngEnabled', 'before', function (args) {
            if (sendingImageFlag || !active) return args;
            if (typeof args[0] === 'boolean') imageManagerDesired = args[0];
            if (!anyImage()) return args;
            var next = args.slice(); next[0] = true; return next;
          });
        }
      }
      function enableImageDecoder() {
        if (!active) return;
        if (!imageManager) {
          try { connectImageManager(valenced.modules.native.getNativeModule('NativeImageManagerModule')); } catch (_) {}
          var RN = valenced.react && valenced.react.ReactNative;
          try { connectImageManager(RN && RN.NativeModules && RN.NativeModules.NativeImageManagerModule); } catch (_) {}
          try { if (RN && RN.TurboModuleRegistry && typeof RN.TurboModuleRegistry.get === 'function')
            connectImageManager(RN.TurboModuleRegistry.get('NativeImageManagerModule')); } catch (_) {}
        }
        if (!imageManager) return;
        var value = anyImage() ? true : imageManagerDesired;
        if (typeof value !== 'boolean') return;
        try {
          sendingImageFlag = true;
          var result = imageManager.setFastImageApngEnabled(value);
          if (result && typeof result.catch === 'function') result.catch(function (error) {});
        } catch (error) {}
        finally { sendingImageFlag = false; }
      }
      retryNativeImage = enableImageDecoder;
      api.cleanup(finders.getModules(filters.withProps('setFastImageApngEnabled'), function (mod) {
        connectImageManager(mod);enableImageDecoder();
      }));
      enableImageDecoder();
      var imageDecoderTimers = [];
      if (typeof setTimeout === 'function') [1000,3000,8000].forEach(function (ms) { imageDecoderTimers.push(setTimeout(enableImageDecoder,ms)); });
      api.cleanup(function () {
        if (typeof clearTimeout === 'function') imageDecoderTimers.forEach(clearTimeout);
        // Restore Discord's last observed request; do not guess an unreadable
        // experiment value if Discord never called this API during our lifetime.
        if (imageManager && typeof imageManagerDesired === 'boolean') {
          try{sendingImageFlag=true;imageManager.setFastImageApngEnabled(imageManagerDesired);}catch (_){}finally{sendingImageFlag=false;}
        }
        retryNativeImage=undefined;
      });
      var userStore, memberStore;
      api.cleanup(finders.getModules(filters.withProps('getUser', 'getCurrentUser'), function (mod) {
        if (active) { userStore = mod;  }
      }));
      api.cleanup(finders.getModules(filters.withProps('getMember', 'getMembers'), function (mod) {
        if (active) { memberStore = mod;  }
      }));
      function decorationAsset(data) {
        if (!data || typeof data !== 'object') return null;
        var asset = data.asset;
        return typeof asset === 'string' && /^[a-z0-9_]+$/i.test(asset) ? asset : null;
      }
      function decorationData(object) {
        if (!object || typeof object !== 'object') return undefined;
        if (object.avatarDecorationData !== undefined) return object.avatarDecorationData;
        if (object.avatar_decoration_data !== undefined) return object.avatar_decoration_data;
        if (object.avatarDecoration !== undefined) return object.avatarDecoration;
        return undefined;
      }
      function withChatDecoration(message) {
        if (!enabled('decorations') || !message || typeof message !== 'object' || Array.isArray(message)) return message;
        // Only native message records: never add schema fields to arbitrary
        // author objects, text AST nodes, image attachments or embeds.
        if (!Object.prototype.hasOwnProperty.call(message, 'avatarURL') &&
            !Object.prototype.hasOwnProperty.call(message, 'avatar_url') &&
            !Object.prototype.hasOwnProperty.call(message, 'avatarDecorationURL')) return message;
        // createMessageContent deliberately omits both avatar URLs on grouped
        // continuations. A cached asset must never create a floating frame.
        var shownAvatar = message.avatarURL || message.avatar_url;
        if (message.isFirst === false || message.showAvatar === false || message.shouldShowAvatar === false ||
            typeof shownAvatar !== 'string' || !shownAvatar.length) return message;
        var current = message.avatarDecorationURL;
        if (typeof current === 'string' && current.length) return message;
        var author = message.author || message.user;
        var id = message.authorId || message.author_id || message.userId || message.user_id || (author && author.id);
        if (!id) {
          var avatar = message.avatarURL || message.avatar_url || '';
          var match = /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/avatars\/(\d+)\//.exec(avatar) ||
            /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/guilds\/\d+\/users\/(\d+)\/avatars\//.exec(avatar);
          if (match) id = match[1];
        }
        var data = decorationData(message);
        if (data === undefined) data = decorationData(author);
        try {
          var guild = message.guildId || message.guild_id;
          if (data === undefined && id && guild && memberStore) {
            var memberData = decorationData(memberStore.getMember(guild, id));
            // Null per-server data falls back to the global decoration.
            if (memberData != null) data = memberData;
          }
          if (data === undefined && id && userStore) {
            var cachedUser = userStore.getUser(id);
            data = decorationData(cachedUser);
          }
        } catch (_) {}
        var asset = decorationAsset(data);
        var sku = data && (data.skuId || data.sku_id);
        var address = sku && /^\d+$/.test(String(sku)) ?
          'https://cdn.discordapp.com/media/v1/collectibles-shop/' + sku + '/animated' :
          asset ? 'https://cdn.discordapp.com/avatar-decoration-presets/' + asset + '.png?size=256&passthrough=true' : null;
        if (!address) return message;
        return Object.assign({}, message, { avatarDecorationURL: address });
      }
      // The final handoff is independent of RowManager's cached generated rows.
      // Current clients use updateRows(ref, { rows }); older NativeChatModule /
      // DCDChatManager clients use updateRows(ref, JSON.stringify(rows)).
      // Per field name, worked out once: is it text/attachments/embeds-like (never touched), and does it name an avatar?
      var SKIP_KEY = /^(?:content|attachments|embeds|components|reactions|pollData|accessibilityActions|codedLinks|postPreviewEmbeds|safetyPolicyNoticeEmbed|safetySystemNotificationEmbed|activityInstanceEmbed|activityRichPresenceInviteEmbed|giftCodes|sharedClientTheme)$/i;
      var keyFlags = new Map();
      function flagsOf(key) {
        var f = keyFlags.get(key);
        if (!f) { f = { skip: SKIP_KEY.test(key), avatar: /avatar/i.test(key) }; if (keyFlags.size < 4000) keyFlags.set(key, f); }
        return f;
      }
      // A picture in a message's components (a link preview such as Roblox's, a media gallery) that reaches the native chat
      // without proxyUrl or loadingState stops the whole message from being drawn ("Fields [proxyUrl, loadingState] are
      // required for type ... UnfurledMediaItem"). Such a picture is given its own address and Discord's "loaded" state;
      // nothing else in the components is changed.
      var MEDIA_LOADED = 2;
      function repairMedia(value, depth) {
        if (depth > 12) return value;
        var copy = value, i, item, next;
        if (Array.isArray(value)) {
          for (i = 0; i < value.length; i++) {
            item = value[i];
            if (!item || typeof item !== 'object') continue;
            next = repairMedia(item, depth + 1);
            if (next !== item) { if (copy === value) copy = value.slice(); copy[i] = next; }
          }
          return copy;
        }
        if (typeof value.url === 'string' && value.url && (value.proxyUrl == null || value.loadingState == null) &&
            ('contentType' in value || 'srcIsAnimated' in value || 'placeholderVersion' in value || 'originalContentType' in value)) {
          copy = Object.assign({}, value);
          if (copy.proxyUrl == null) copy.proxyUrl = value.url;
          if (copy.loadingState == null) copy.loadingState = MEDIA_LOADED;
        }
        for (var key in value) {
          item = value[key];
          if (!item || typeof item !== 'object' || !Object.prototype.hasOwnProperty.call(value, key)) continue;
          next = repairMedia(item, depth + 1);
          if (next !== item) { if (copy === value) copy = Object.assign({}, value); copy[key] = next; }
        }
        return copy;
      }
      function rewriteChatPayload(payload) {
        var asJSON = typeof payload === 'string';
        var root = payload;
        if (asJSON) {
          if (!/^\s*[\[{]/.test(payload)) return payload;
          try { root = JSON.parse(payload); } catch (_) { return payload; }
        }
        if (!root || typeof root !== 'object') return payload;
        var budget = 20000;
        var ancestors = new WeakSet();
        function walk(value, avatarContext, depth, fieldName) {
          if (--budget < 0 || depth > 20) return value;
          if (typeof value === 'string') {
            // Some native wrappers serialize rows inside their rows/data field.
            if (fieldName && fieldName.length === 4 && /^(?:rows|data)$/i.test(fieldName) && /^\s*[\[{]/.test(value)) {
              try { var decoded = JSON.parse(value); var nested = walk(decoded, false, depth + 1);
                return nested === decoded ? value : JSON.stringify(nested);
              } catch (_) { return value; }
            }
            // Only the strings of avatar fields are ever changed.
            if (!avatarContext) return value;
            if (!enabled('avatars') && !enabled('decorations')) return value;
            if (avatarContext) {
              var decoratedURL = enabled('decorations') ? animatedDecorationURL(value) : value;
              if (decoratedURL !== value) {  return decoratedURL; }
            }
            if (!avatarContext || !/^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/(?:avatars\/|guilds\/[^/]+\/users\/[^/]+\/avatars\/)/i.test(value) || !/\/a_[a-z0-9_]+\./i.test(value)) return value;
            var url = animatedURL(value);
            return url;
          }
          if (!value || typeof value !== 'object' || ancestors.has(value)) return value;
          ancestors.add(value);
          var copy = value;
          if (Array.isArray(value)) {
            value.forEach(function (item, i) {
              var next = walk(item, avatarContext, depth + 1);
              if (next !== item) { if (copy === value) copy = value.slice(); copy[i] = next; }
            });
          } else {
            if (fieldName === 'message' || Object.prototype.hasOwnProperty.call(value, 'avatarURL'))
              copy = mapMessage(value, 0);
            copy = withChatDecoration(copy);
            var avatarNode = avatarContext || value.type === 'avatar';
            Object.keys(value).forEach(function (key) {
              // Chat text, attachments, embeds and other parts that never hold an avatar keep their exact contents.
              var flags = flagsOf(key);
              if (flags.skip) {
                if (key === 'components') {
                  var repaired = value[key] && typeof value[key] === 'object' ? repairMedia(value[key], 0) : value[key];
                  if (repaired !== value[key]) { if (copy === value) copy = Object.assign({}, value); copy[key] = repaired; }
                }
                return;
              }
              var next = walk(value[key], avatarNode || flags.avatar, depth + 1, key);
              if (next !== value[key]) { if (copy === value) copy = Object.assign({}, value); copy[key] = next; }
            });
          }
          ancestors.delete(value);
          return copy;
        }
        var result = walk(root, false, 0);
        return result === root ? payload : asJSON ? JSON.stringify(result) : result;
      }
      function attachChatBridge(mod) {
        if (!active || !mod || typeof mod.updateRows !== 'function') return;
        hook(mod, 'updateRows', 'before', function (args) {
          if (!active || (!enabled('avatars') && !enabled('decorations') && !enabled('emojis') && !enabled('stickers'))) return args;
          try {
            var payload = rewriteChatPayload(args[1]);
            if (payload === args[1]) return args;
            var next = args.slice(); next[1] = payload; return next;
          } catch (error) {
            report(error);
            return args;
          }
        });
      }
      api.cleanup(finders.getModules(filters.withProps('updateRows', 'clearRows', 'scrollToBottom'), attachChatBridge));
      retryNativeBridges = function () {
        if (!active) return;
        ['NativeChatModule', 'DCDChatManager'].forEach(function (name) {
          try { attachChatBridge(valenced.modules.native.getNativeModule(name)); } catch (_) {}
        });
      };
      retryNativeBridges();
      api.cleanup(function () { retryNativeBridges = undefined; });
      // User.getAvatarURL is an instance method, so withProps('getAvatarURL')
      // does not find it on the constructor export.
      if (typeof filters.createFilterGenerator === 'function') {
        var withUserAvatarModel = filters.createFilterGenerator(function (_, id, mod) {
          return !!(mod && mod.prototype && typeof mod.prototype.getAvatarURL === 'function');
        }, function () { return 'alwaysAnimate.userAvatarModel'; });
        api.cleanup(finders.getModules(withUserAvatarModel(), function (User) {
          hook(User.prototype, 'getAvatarURL', 'after', function (result) {
            return active && enabled('avatars') ? mapSource(result) : result;
          });
        }));
      }
      // Patch the actual mobile Avatar memo component, including when the
      // caller captured its reference before a JSX factory could be patched.
      api.cleanup(finders.getModules(filters.withProps('getStatusSize'), function (mod) {
        if (!active) return;
        var avatar = mod.default;
        if (avatar && typeof avatar.type === 'function') {
          hook(avatar, 'type', 'before', function (args) {
            if (!active || !enabled('avatars') || !args[0]) return args;
            var next = args.slice();
            next[0] = Object.assign({}, args[0], { animate: true });
            return next;
          });
        }
      }));
      // An avatar with a cutout (a hole for a status dot, or the next face of a pile) that only has the old cutout
      // description is drawn through react-native-svg, which crashes on an animated picture, so those stay still (see
      // svgImageProps). Discord's other way to draw a cutout, a native clip around a FastImage, plays them: the old
      // description is turned into that one, worked out the way Discord's SVG mask places its circle.
      api.cleanup(finders.getModules(filters.withProps('AVATAR_SIZE_MAP', 'CutoutDirection', 'CutoutType'), function (mod) {
        if (!active) return;
        var image = mod.default;
        if (!image || typeof image.type !== 'function') return;
        hook(image, 'type', 'before', function (args) {
          if (!active || !enabled('avatars') || !args[0]) return args;
          var cutouts = nativeCutouts(args[0], mod);
          if (!cutouts) return args;
          var next = args.slice();
          next[0] = Object.assign({}, args[0], { cutout: Object.assign({}, args[0].cutout, { nativeCutouts: cutouts }) });
          return next;
        });
      }));
      api.cleanup(finders.getModules(filters.withName('GuildIcon'), function (GuildIcon) {
        if (!active || !GuildIcon.prototype) return;
        hook(GuildIcon.prototype, 'render', 'instead', function (args, original) {
          if (!active || !enabled('serverIcons')) return original.apply(this, args);
          var previous = this.props;
          this.props = Object.assign({}, previous, { animate: true });
          try { return original.apply(this, args); }
          finally { this.props = previous; }
        });
      }));
      // The mobile ImageResolver uses an explicit second argument for user
      // avatars and canAnimate in the other two options objects.
      ['getUserAvatarURL', 'getGuildMemberAvatarURLSimple', 'getAvatarDecorationURL'].forEach(function (key) {
        api.cleanup(finders.getModules(filters.withProps(key), function (mod) {
          if (!active) return;
          // Use a separate registration key so before and after may coexist.
          var unpatch;
          try {
            unpatch = patcher.before(mod, key, function (args) {
              if (!active || !enabled(key === 'getAvatarDecorationURL' ? 'decorations' : 'avatars')) return args;
              var next = args.slice();
              if (key === 'getUserAvatarURL') next[1] = true;
              else if (args[0] && typeof args[0] === 'object')
                next[0] = Object.assign({}, args[0], { canAnimate: true });
              return next;
            });
            api.cleanup(unpatch);
          } catch (error) {
            report(error);
          }
        }));
      });
      // Match Discord's normal emoji setting path. Do not change relationship
      // stores, block filtering, visibility flags or the static emoji fallback.
      api.cleanup(finders.getModules(filters.withProps('AnimateEmoji'), function (mod) {
        var root = mod && (mod.AnimateEmoji ? mod : mod.default);
        var target = root && root.AnimateEmoji;
        if (!target) return;
        ['getSetting', 'useSetting'].forEach(function (method) {
          hook(target, method, 'after', function (result) {
            return active && enabled('emojis') ? true : result;
          });
        });
      }));
      api.cleanup(finders.getModules(filters.withProps('getCustomEmojiById'), function (mod) {
        if (active) emojiStore = mod;
      }));
      function isAnimatedEmoji(node) {
        if (node.animated === true || /\.gif(?:[?#]|$)/i.test(node.src || '')) return true;
        try { return !!(emojiStore && node.id && emojiStore.getCustomEmojiById(node.id)?.animated); }
        catch (_) { return false; }
      }
      function mapNodes(nodes, depth, emojiInfo) {
        if (!Array.isArray(nodes) || depth > 16) return nodes;
        var changed = false;
        var next = nodes.map(function (node) {
          if (!node || typeof node !== 'object') return node;
          // Leave spoiler subtrees hidden until Discord reveals them.
          if (/spoiler/i.test(node.type || '')) return node;
          var out = node;
          if (enabled('emojis') && node.type === 'customEmoji' && isAnimatedEmoji(node)) {
            if (emojiInfo) emojiInfo.animated = true;
            var src = node.src;
            if (typeof src === 'string' && /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/emojis\/\d+\.(?:png|webp|gif)(?:[?#]|$)/i.test(src)) {
              src = src.replace(/\.(?:png|webp)(?=[?#]|$)/i, '.gif');
              if (node.src !== src) out = Object.assign({}, node, { src: src });
            }
          }
          var content = mapNodes(node.content, depth + 1, emojiInfo);
          if (content !== node.content) out = Object.assign({}, out, { content: content });
          if (out !== node) changed = true;
          return out;
        });
        return changed ? next : nodes;
      }
      function mapMessage(message, depth) {
        if (!message || depth > 4) return message;
        var out = message;
        function set(key, value) {
          if (value === message[key]) return;
          if (out === message) out = Object.assign({}, message);
          out[key] = value;
        }
        if (anyImage()) {
          ['avatarURL', 'guildAvatarURL', 'avatarDecorationURL'].forEach(function (key) {
            if (typeof message[key] === 'string') set(key, animatedURL(message[key]));
          });
        }
        if (enabled('emojis')) {
          var emojiInfo = { animated: false };
          set('content', mapNodes(message.content, 0, emojiInfo));
          if ('animateEmoji' in message || emojiInfo.animated) set('animateEmoji', true);
        }
        if (enabled('stickers') && Array.isArray(message.stickers)) {
          var changed = false;
          var stickers = message.stickers.map(function (sticker) {
            if (!sticker || [2, 3, 4].indexOf(sticker.format_type) < 0 || sticker.renderMode === 0) return sticker;
            changed = true;
            return Object.assign({}, sticker, { renderMode: 0 });
          });
          if (changed) set('stickers', stickers);
        }
        var reply = message.referencedMessage;
        if (reply && reply.message) {
          var transformed = mapMessage(reply.message, depth + 1);
          if (transformed !== reply.message) set('referencedMessage', Object.assign({}, reply, { message: transformed }));
        }
        return out;
      }
      // Native Android chat rows bypass React; use the same RowManager hook
      // used by Valenced community plugins, and preserve cached row objects.
      api.cleanup(finders.getModules(filters.withName('RowManager'), function (RowManager) {
        if (!active || !RowManager.prototype || rowHooked.has(RowManager.prototype)) return;
        var proto = RowManager.prototype;
        if (typeof proto.generate !== 'function') return;
        rowHooked.add(proto);
        hook(proto, 'generate', 'after', function (row) {
          if (!active || !row || !row.message || (row.type !== 1 && row.rowType !== 1)) return row;
          var message = mapMessage(row.message, 0);
          return message === row.message ? row : Object.assign({}, row, { message: message });
        });
      }));
      // Catch both already-loaded and future JSX factories without requiring
      // every Discord module or running a polling timer.
      api.cleanup(finders.getModules(filters.withProps('jsx', 'jsxs'), function (runtime) {
        if (!active) return;
        ['jsx', 'jsxs'].forEach(function (key) {
          hook(runtime, key, 'before', function (args) {
            if (!active) return args;
            var props = mediaProps(args[0], args[1]);
            if (props === args[1]) return args;
            var next = args.slice(); next[1] = props; return next;
          });
        });
      }));
      api.cleanup(finders.getModules(filters.withProps('createElement', 'useState'), function (React) {
        if (!active) return;
        hook(React, 'createElement', 'before', function (args) {
          if (!active) return args;
          var props = mediaProps(args[0], args[1]);
          if (props === args[1]) return args;
          var next = args.slice(); next[1] = props; return next;
        });
      }));
      IMAGE_METHODS.forEach(function (key) {
        api.cleanup(finders.getModules(filters.withProps(key), function (mod) {
          if (!active) return;
          hook(mod, key, 'after', function (result) {
            var next = active && anyImage() ? mapSource(result) : result;
            return next;
          });
        }));
      });
      // getEmojiURL's options.animated is deliberately left intact: forcing
      // static emoji IDs to GIF would request files which do not exist.

      // ----- Extras by MarkLong0467: GIFs, "Reduce motion" and a redraw of the pictures already on screen -----
      (function () {
        // GIFs: Discord's "Play GIFs automatically" setting answers yes while the switch is on.
        var patchedGifSettings = new WeakSet();
        api.cleanup(finders.getModules(filters.withProps('AnimateEmoji', 'AnimateStickers', 'GifAutoPlay'), function (mod) {
          var root = mod && (mod.AnimateEmoji ? mod : mod.default);
          var target = root && root.GifAutoPlay;
          if (!target || patchedGifSettings.has(target)) return;
          patchedGifSettings.add(target);
          ['getSetting', 'useSetting'].forEach(function (method) {
            if (typeof target[method] !== 'function') return;
            try {
              api.cleanup(patcher.after(target, method, function (result) { return enabled('gifs') ? true : result; }));
            } catch (error) {
              report(error);
            }
          });
        }));

        // "Reduce motion": AccessibilityStore.useReducedMotion / prefersReducedMotion are getters on the store's
        // prototype; the store gets its own getters in front of them that answer "no" while the switch is on.
        function descriptorOf(object, name) {
          for (var o = object; o; o = Object.getPrototypeOf(o)) {
            var d = Object.getOwnPropertyDescriptor(o, name);
            if (d) return d;
          }
          return null;
        }
        try {
          var allStores = valenced.discord && valenced.discord.flux && valenced.discord.flux.Stores;
          var store = allStores && allStores.AccessibilityStore;
          if (store) {
            var names = ['useReducedMotion', 'prefersReducedMotion'];
            var own = {};
            names.forEach(function (name) {
              var original = descriptorOf(store, name);
              if (!original) return;
              own[name] = Object.getOwnPropertyDescriptor(store, name);
              try {
                Object.defineProperty(store, name, {
                  configurable: true,
                  enumerable: original.enumerable,
                  get: function () {
                    var real = original.get ? original.get.call(store) : original.value;
                    return enabled('motion') ? false : real;
                  }
                });
              } catch (error) {
                report(error);
              }
            });
            api.cleanup(function () {
              names.forEach(function (name) {
                try { if (own[name]) Object.defineProperty(store, name, own[name]); else delete store[name]; } catch (_) {}
              });
            });
            try { if (typeof store.emitChange === 'function') store.emitChange(); } catch (_) {}
          }
        } catch (error) {
          report(error);
        }

        // Pause when switching: opening or closing a chat and opening the DM list change the screen (the root navigator's
        // "state" event, counted only when the screen shown changes); switching server, channel or DM selects a channel.
        function pauseNow(reason) {
          var seconds = pauseSeconds();
          if (!active || !seconds) return;
          callNative('marklong.alwaysanimate.pause', [Math.round(seconds * 1000)]);
        }
        try {
          api.cleanup(valenced.discord.flux.onFluxEventDispatched('CHANNEL_SELECT', function (payload) {
            pauseNow('channel');
            return payload;
          }));
        } catch (error) {
          report(error);
        }
        var watchedRefs = new WeakSet();
        var lastScreen = '';
        api.cleanup(finders.getModules(filters.withProps('getRootNavigationRef'), function (mod) {
          if (!active) return;
          var ref;
          try { ref = mod.getRootNavigationRef(); } catch (_) {}
          if (!ref || typeof ref.addListener !== 'function' || watchedRefs.has(ref)) return;
          watchedRefs.add(ref);
          var off = ref.addListener('state', function () {
            var route;
            try { route = typeof ref.getCurrentRoute === 'function' ? ref.getCurrentRoute() : null; } catch (_) {}
            var screen = route ? String(route.key || route.name || '') : '';
            if (screen && screen === lastScreen) return;
            lastScreen = screen;
            pauseNow('screen');
          });
          if (typeof off === 'function') api.cleanup(off);
        }));

        // The server list and other screens were drawn before the plugin was in place: draw them again.
        if (typeof setTimeout === 'function') {
          var timers = [1500, 5000].map(function (ms) { return setTimeout(refreshPictures, ms); });
          api.cleanup(function () { timers.forEach(function (id) { if (typeof clearTimeout === 'function') clearTimeout(id); }); });
        }
      })();
    },
    start: async function (api) {
      storage = api.jsonStorage;
      if (storage && typeof storage.get === 'function') await storage.get();
      if (retryNativeBridges) retryNativeBridges();
      if (retryNativeImage) retryNativeImage();
      sendScroll(!!(storage && storage.cache && storage.cache.pauseScroll));
    },
    SettingsComponent: SettingsComponent
  }) };
})()
