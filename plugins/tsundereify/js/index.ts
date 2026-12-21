import { ToastActionCreators } from '@valenced/discord/actions'
import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { insteadSafe as instead } from '../../../shared/patch'
import { tsundereify } from './tsundereify'

interface MessageActions {
	sendMessage(
		channelId: string,
		message: { content?: string },
		...rest: unknown[]
	): unknown
	receiveMessage: unknown
}

// Messages this plugin already rewrote, so a resend of the same message is not rewritten twice.
const rewritten = new WeakSet<object>()

export default plugin<{ jsonStorage: { enabled: boolean } }>({
	jsonStorage: { load: true, default: { enabled: true } },
	start({ cleanup, jsonStorage, commands }: any) {
		const isOn = () => jsonStorage.cache?.enabled ?? true

		cleanup(
			commands.commands.registerCommand({
				name: 'tsundereify',
				description:
					'Turn Tsundereify on or off. Leave it empty to switch.',
				options: [
					{
						name: 'enabled',
						description: 'On or off. Leave empty to switch.',
						type: 5, // BOOLEAN
						required: false,
					},
				],
				execute: (args: { value?: boolean }[]) => {
					const enabled = args[0]?.value ?? !isOn()
					jsonStorage.set({ enabled })
					ToastActionCreators.open('tsundereify-toggle', {
						text: `Tsundereify is ${enabled ? 'on' : 'off'}`,
					})
				},
			}),
			getModules(
				withProps<MessageActions>('sendMessage', 'receiveMessage'),
				messages => {
					cleanup(
						instead(
							messages,
							'sendMessage',
							function (args, original) {
								const message = args[1]
								if (
									isOn() &&
									typeof message?.content === 'string' &&
									!rewritten.has(message)
								) {
									const content = tsundereify(message.content)
									if (content !== message.content) {
										args[1] = { ...message, content }
										rewritten.add(args[1])
									}
								}
								return Reflect.apply(original, this, args)
							},
						),
					)
				},
			),
		)
	},
})
