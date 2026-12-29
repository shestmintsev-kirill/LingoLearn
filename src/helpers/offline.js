import { getDoc, getDocFromCache } from 'firebase/firestore'
import { reportError } from '@/services/errorReport'
import { isDemo } from '@/services/demo'
import snackBar from '@/services/snackBar'

const SERVER_WAIT_MS = 2500

/** Result of the promise, or the fallback if it takes longer */
export const withTimeout = (promise, ms, fallback) => {
	let timer
	const timeout = new Promise((resolve) => {
		timer = setTimeout(() => resolve(fallback), ms)
	})
	return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/**
 * Firestore applies a write locally at once, but its promise waits for the server, offline — forever.
 * Waits only briefly for possible errors; a later one is shown as a message.
 */
export const applyWrite = async (writing) => {
	let isWaiting = true
	const handled = writing.catch((error) => {
		if (isWaiting) throw error
		reportError(error, 'firestore.write')
		snackBar.error('Some changes were not saved')
	})
	try {
		await withTimeout(handled, navigator.onLine && !isDemo() ? SERVER_WAIT_MS : 0)
	} finally {
		isWaiting = false
	}
}

/** Fresh document if the server answers in time, otherwise the copy saved on the device */
export const loadDoc = async (ref) => {
	const loading = getDoc(ref)
	const answer = loading.catch(() => null) // refused: the saved copy is still better than nothing
	const fresh = await withTimeout(answer, navigator.onLine ? SERVER_WAIT_MS : 0, null)
	return fresh ?? getDocFromCache(ref).catch(() => loading)
}
