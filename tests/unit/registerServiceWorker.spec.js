import { expect, it, vi } from 'vitest'

it('looks for updates every time the app comes back to the screen', async () => {
	const registration = { waiting: null, update: vi.fn().mockRejectedValue(new Error('offline')) }
	const Workbox = class {
		addEventListener() {}
		register = async () => registration
	}
	vi.doMock('workbox-window', () => ({ Workbox }))
	vi.stubEnv('PROD', true)
	vi.stubGlobal('navigator', { serviceWorker: {} })
	const { appUpdateAvailable } = await import('@/services/appUpdate')
	await import('@/registerServiceWorker')
	await vi.waitFor(() => {
		document.dispatchEvent(new Event('visibilitychange'))
		expect(registration.update).toHaveBeenCalled()
	})
	expect(appUpdateAvailable.value).toBe(false)

	// Workbox itself stays silent about the second update of a long open app
	registration.waiting = {}
	document.dispatchEvent(new Event('visibilitychange'))
	expect(appUpdateAvailable.value).toBe(true)
})
