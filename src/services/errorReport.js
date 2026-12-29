import { logEvent } from 'firebase/analytics'
import { analytics } from '@/plugins/firebase'

const MAX_REPORTS = 20
const MAX_DESCRIPTION_LENGTH = 100 // Google Analytics cuts longer values

/** Not a fault of the app: no network, a mistyped password, a closed window */
const EXPECTED_CODES = new Set([
	'unavailable',
	'auth/network-request-failed',
	'auth/invalid-email',
	'auth/user-disabled',
	'auth/user-not-found',
	'auth/user-mismatch',
	'auth/wrong-password',
	'auth/invalid-credential',
	'auth/email-already-in-use',
	'auth/weak-password',
	'auth/too-many-requests',
	'auth/popup-closed-by-user',
	'auth/cancelled-popup-request',
	'auth/popup-blocked'
])

const sent = new Set()

const pick = (value, pattern) => (typeof value === 'string' && pattern.test(value) ? value : '')

/** Place in the built code, our own one if possible: "index-AbC123.js:10:2345" */
const getPosition = (error) => {
	const positions = String(error?.stack ?? '').match(/\/assets\/[\w-]+\.js:\d+:\d+/g) ?? []
	const position = positions.find((item) => item.startsWith('/assets/index-')) ?? positions[0] ?? ''
	return position.replace('/assets/', '')
}

/**
 * The text of an error is never sent: it may quote a card or hold the id of the user.
 * The kind of the error and the place in the code are enough to find it.
 */
const describeError = (error, place) =>
	[place, pick(error?.name, /^\w{1,40}$/) || 'Unknown', pick(error?.code, /^[\w/-]{1,50}$/), getPosition(error)]
		.filter(Boolean)
		.join(' ')
		.slice(0, MAX_DESCRIPTION_LENGTH)

const send = async (error, place, fatal) => {
	if (!navigator.onLine || EXPECTED_CODES.has(error?.code)) return
	const description = describeError(error, place)
	// One broken place may fail every second
	if (sent.has(description) || sent.size >= MAX_REPORTS) return
	sent.add(description)
	const instance = await analytics
	if (instance) logEvent(instance, 'exception', { description, fatal })
}

/** For errors the app has handled. The place is a fixed name, never data */
export const reportError = (error, place) => {
	console.warn(error)
	send(error, place, false).catch(() => {})
}

const reportCrash = (error, place) => send(error, place, true).catch(() => {})

/** Errors nobody has handled */
export const watchErrors = (app) => {
	app.config.errorHandler = (error) => {
		console.error(error)
		reportCrash(error, 'vue')
	}
	// Browser extensions and the browser itself fail here too, only our own code is of interest
	const isOurs = (error) => Boolean(getPosition(error) || error?.code)
	window.addEventListener('error', ({ error }) => isOurs(error) && reportCrash(error, 'window'))
	window.addEventListener('unhandledrejection', ({ reason }) => isOurs(reason) && reportCrash(reason, 'promise'))
}
