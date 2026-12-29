import { ref } from 'vue'

export const appUpdateAvailable = ref(false)

let waitingRegistration = null
let reportedWorker = null

/** Shows the banner once for every new version, so "Later" is not asked again */
export const notifyAppUpdate = (registration) => {
	const worker = registration?.waiting
	if (!worker || worker === reportedWorker) return
	reportedWorker = worker
	waitingRegistration = registration
	appUpdateAvailable.value = true
}

export const dismissAppUpdate = () => {
	appUpdateAvailable.value = false
}

export const applyAppUpdate = () => {
	const registration = waitingRegistration
	const waitingWorker = registration?.waiting
	if (!waitingWorker) {
		window.location.reload()
		return
	}

	waitingWorker.postMessage({ type: 'SKIP_WAITING' })

	let hasReloaded = false
	const reloadOnce = () => {
		if (hasReloaded) return
		hasReloaded = true
		window.location.reload()
	}

	if (navigator.serviceWorker) {
		navigator.serviceWorker.addEventListener('controllerchange', reloadOnce, { once: true })
	}

	window.setTimeout(reloadOnce, 3000)
}