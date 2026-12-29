import { Dialog } from 'quasar'

/** Resolves to true if the user agrees */
export const confirm = ({ title, message, ok, color = 'negative', persistent = true }) =>
	new Promise((resolve) => {
		Dialog.create({
			title,
			message,
			persistent,
			cancel: { flat: true, label: 'Cancel' },
			ok: { unelevated: true, color, label: ok }
		})
			.onOk(() => resolve(true))
			.onDismiss(() => resolve(false)) // comes after onOk too, then it changes nothing
	})
