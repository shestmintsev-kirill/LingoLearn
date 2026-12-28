import { useNetwork } from '@vueuse/core'
import { useQuasar } from 'quasar'
import { watch } from 'vue'

export default () => {
	const { isOnline } = useNetwork()
	const $q = useQuasar()

	watch(isOnline, (nv) => {
		const connectionWrongBody = {
			message: 'No internet connection',
			boxClass: 'app-offline',
			spinnerColor: 'primary'
		}
		if (!nv) $q.loading.show(connectionWrongBody)
		else $q.loading.hide()
	})

	return {}
}
