import { onSnapshot } from 'firebase/firestore'
import { reportError } from '@/services/errorReport'

const RETRY_MIN_MS = 3000
const RETRY_MAX_MS = 60 * 1000

/**
 * onSnapshot that survives errors. Firestore waits out a lost connection itself,
 * but after an error it drops the listener for good, so it is started again with growing pauses.
 */
export const subscribe = (ref, onNext, onError) => {
	let stop = null
	let timer = null
	let delay = RETRY_MIN_MS

	const start = () => {
		stop = onSnapshot(
			ref,
			(snapshot) => {
				// The saved copy comes even if the server refuses, so it does not mean the problem is over
				if (!snapshot.metadata.fromCache) delay = RETRY_MIN_MS
				onNext(snapshot)
			},
			(error) => {
				reportError(error, 'firestore.listen')
				timer = setTimeout(start, delay)
				delay = Math.min(delay * 2, RETRY_MAX_MS)
				onError?.(error)
			}
		)
	}
	start()

	return () => {
		clearTimeout(timer)
		stop?.()
	}
}
