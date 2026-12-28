/* eslint-disable no-console */

import { register } from 'register-service-worker'
import { notifyAppUpdate } from '@/services/appUpdate'

if (process.env.NODE_ENV === 'production') {
	register(`${process.env.BASE_URL}service-worker.js`, {
		ready() {
			console.log('App is being served from cache by a service worker.\n' + 'For more details, visit https://goo.gl/AFskqB')
		},
		registered(registration) {
			console.log('Service worker has been registered.')
			// An installed app is resumed rather than reopened, so look for updates every time it comes back
			document.addEventListener('visibilitychange', () => {
				if (document.visibilityState === 'visible') registration.update().catch(() => {})
			})
		},
		cached() {
			console.log('Content has been cached for offline use.')
		},
		updatefound() {
			console.log('New content is downloading.')
		},
		updated(registration) {
			console.log('New content is available; notify user.')
			notifyAppUpdate(registration)
		},
		offline() {
			console.log('No internet connection found. App is running in offline mode.')
		},
		error(error) {
			console.error('Error during service worker registration:', error)
		}
	})
}
