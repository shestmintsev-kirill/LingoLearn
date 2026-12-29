import { Workbox } from 'workbox-window'
import { notifyAppUpdate } from '@/services/appUpdate'

const registerServiceWorker = async () => {
	const workbox = new Workbox(`${import.meta.env.BASE_URL}service-worker.js`)
	let registration = null
	workbox.addEventListener('waiting', () => notifyAppUpdate(registration))

	registration = await workbox.register()
	notifyAppUpdate(registration) // downloaded earlier, but not applied

	// An installed app is resumed rather than reopened, so look for updates every time it comes back
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState !== 'visible') return
		// Workbox reports only the first update found while the app is open
		notifyAppUpdate(registration)
		registration.update().catch(() => {}) // offline
	})
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
	registerServiceWorker().catch((error) => console.error('Error during service worker registration:', error))
}
