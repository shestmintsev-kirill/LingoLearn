import { logEvent } from 'firebase/analytics'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('firebase/analytics', () => ({ logEvent: vi.fn() }))
vi.mock('@/plugins/firebase', () => ({ analytics: Promise.resolve({}) }))

const sentReports = async () => {
	await new Promise((resolve) => setTimeout(resolve, 0))
	return logEvent.mock.calls.map(([, name, params]) => ({ name, ...params }))
}
const makeError = (fields) => Object.assign(new Error('secret text'), { stack: '' }, fields)

let reportError
let watchErrors

beforeEach(async () => {
	vi.resetModules() // reports already sent are remembered
	logEvent.mockClear()
	vi.spyOn(console, 'warn').mockImplementation(() => {})
	vi.spyOn(console, 'error').mockImplementation(() => {})
	;({ reportError, watchErrors } = await import('@/services/errorReport'))
})

describe('a report', () => {
	it('tells what has failed and where', async () => {
		const stack = `Error: x
    at a (https://app.test/assets/libs-Ab_1.js:1:20)
    at b (https://app.test/assets/index-Cd-2.js:3:456)`
		reportError(makeError({ name: 'FirebaseError', code: 'permission-denied', stack }), 'cards.import')
		expect(await sentReports()).toEqual([
			{ name: 'exception', description: 'cards.import FirebaseError permission-denied index-Cd-2.js:3:456', fatal: false }
		])
	})

	it('never holds words of the cards or personal data', async () => {
		let parseError
		try {
			JSON.parse('собака')
		} catch (error) {
			parseError = error
		}
		reportError(parseError, 'one')
		reportError(makeError({ message: 'No document to update: users/uid123/cards/dog', stack: 'Error: users/uid123/cards/dog me@example.test' }), 'two')
		reportError(makeError({ name: 'me@example.test', code: 'собака dog' }), 'three')
		reportError('me@example.test', 'four')
		expect((await sentReports()).map(({ description }) => description)).toEqual(['one SyntaxError', 'two Error', 'three Unknown', 'four Unknown'])
	})

	it('is sent once for an error that repeats', async () => {
		for (let i = 0; i < 5; i++) reportError(makeError(), 'firestore.listen')
		expect(await sentReports()).toHaveLength(1)
	})

	it('is not sent for a wrong password or a lost connection', async () => {
		reportError(makeError({ code: 'auth/invalid-credential' }), 'auth.login')
		reportError(makeError({ code: 'unavailable' }), 'app.load')
		vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
		reportError(makeError(), 'app.load')
		expect(await sentReports()).toEqual([])
	})
})

it('errors nobody has handled are reported, but not those of browser extensions', async () => {
	const app = { config: {} }
	watchErrors(app)
	app.config.errorHandler(makeError({ name: 'TypeError' }))
	window.dispatchEvent(new ErrorEvent('error', { error: makeError({ stack: 'at chrome-extension://abc/x.js:1:1' }) }))
	window.dispatchEvent(new ErrorEvent('error', { error: null, message: 'ResizeObserver loop' }))
	window.dispatchEvent(new ErrorEvent('error', { error: makeError({ stack: 'https://app.test/assets/index-A.js:1:2' }) }))
	window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: makeError({ code: 'permission-denied' }) }))
	expect(await sentReports()).toMatchObject([
		{ description: 'vue TypeError', fatal: true },
		{ description: 'window Error index-A.js:1:2', fatal: true },
		{ description: 'promise Error permission-denied', fatal: true }
	])
})
