import { Notify } from 'quasar'
import { iconClose } from '@/common/icons'

const show = (type, message, timeout) =>
	Notify.create({
		message,
		timeout,
		position: 'top',
		textColor: undefined, // white by default, unreadable on the light colors of the dark theme
		classes: `app-toast app-toast--${type}`,
		actions: [{ icon: iconClose, round: true, dense: true, color: 'inherit', 'aria-label': 'Close' }]
	})

export default {
	success: (message = '', timeout = 2500) => show('success', message, timeout),
	warning: (message = '', timeout = 6000) => show('warning', message, timeout),
	error: (message = '', timeout = 6000) => show('error', message, timeout)
}
