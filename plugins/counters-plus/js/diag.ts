/** What the plugin found in Discord this session. Shown in settings, so a missing counter can be told apart. */
export const diag = {
	fastList: 'not looked up yet' as string,
	constants: false,
	patched: 0,
	sections: '',
	props: '',
	rows: '',
	seen: new Set<string>(),
}
