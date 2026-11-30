import type { PluginApi } from '@valenced/plugins/types'

/** Set in `start`; read by the settings page. */
export const state: { pluginSettings?: PluginApi['pluginSettings'] } = {}
