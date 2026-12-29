import { beforeEach, describe, expect, it, vi } from 'vitest'

const makeWorker = () => ({ postMessage: vi.fn() })

describe('app update', () => {
	let update
	let reload
	let serviceWorker

	beforeEach(async () => {
		reload = vi.fn()
		serviceWorker = new EventTarget()
		vi.stubGlobal('location', { reload })
		vi.stubGlobal('navigator', { serviceWorker })
		vi.useFakeTimers()
		vi.resetModules() // the service remembers the reported version
		update = await import('@/services/appUpdate')
	})

	it('is not offered while no version waits', () => {
		update.notifyAppUpdate({ waiting: null })
		expect(update.appUpdateAvailable.value).toBe(false)
	})

	it('is offered once for every version', () => {
		const registration = { waiting: makeWorker() }
		update.notifyAppUpdate(registration)
		expect(update.appUpdateAvailable.value).toBe(true)

		update.dismissAppUpdate()
		update.notifyAppUpdate(registration)
		expect(update.appUpdateAvailable.value).toBe(false)

		registration.waiting = makeWorker()
		update.notifyAppUpdate(registration)
		expect(update.appUpdateAvailable.value).toBe(true)
	})

	it('turns on the newest version and reloads the page once', () => {
		const old = makeWorker()
		const registration = { waiting: old }
		update.notifyAppUpdate(registration)
		registration.waiting = makeWorker()

		update.applyAppUpdate()
		expect(registration.waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
		expect(old.postMessage).not.toHaveBeenCalled()
		expect(reload).not.toHaveBeenCalled()

		serviceWorker.dispatchEvent(new Event('controllerchange'))
		vi.advanceTimersByTime(10000)
		expect(reload).toHaveBeenCalledOnce()
	})

	it('reloads even if the new version does not answer', () => {
		update.notifyAppUpdate({ waiting: makeWorker() })
		update.applyAppUpdate()
		vi.advanceTimersByTime(3000)
		expect(reload).toHaveBeenCalledOnce()
	})
})
