import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyWrite, loadDoc } from '@/helpers/offline'
import { fakeDb } from '../support/fakeFirestore'

const never = () => new Promise(() => {})
const setOnLine = (value) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value)

beforeEach(() => vi.useFakeTimers())

describe('applyWrite', () => {
	it('does not wait for the server without a connection', async () => {
		setOnLine(false)
		const done = vi.fn()
		applyWrite(never()).then(done)
		await vi.advanceTimersByTimeAsync(0)
		expect(done).toHaveBeenCalled()
	})

	it('waits only briefly for a slow server', async () => {
		setOnLine(true)
		const done = vi.fn()
		applyWrite(never()).then(done)
		await vi.advanceTimersByTimeAsync(1000)
		expect(done).not.toHaveBeenCalled()
		await vi.advanceTimersByTimeAsync(2000)
		expect(done).toHaveBeenCalled()
	})

	it('passes an error on, so the caller can show it', async () => {
		setOnLine(true)
		await expect(applyWrite(Promise.reject(new Error('denied')))).rejects.toThrow('denied')
	})
})

describe('loadDoc', () => {
	const ref = { path: 'settings/u1' }

	it('returns the copy from the device when the server is silent', async () => {
		setOnLine(false)
		fakeDb.setOnline(false)
		fakeDb.seed({ 'settings/u1': { lang: 'it' } })
		const loading = loadDoc(ref)
		await vi.advanceTimersByTimeAsync(0)
		expect((await loading).data()).toEqual({ lang: 'it' })
	})

	it('returns the copy from the device when the server refuses', async () => {
		fakeDb.seed({ 'settings/u1': { lang: 'it' } })
		fakeDb.deny('settings/u1')
		expect((await loadDoc(ref)).data()).toEqual({ lang: 'it' })
	})

	it('fails when there is no copy either, rather than returning an empty document', async () => {
		setOnLine(false)
		fakeDb.setOnline(false)
		const loading = expect(loadDoc(ref)).rejects.toThrow('Failed to get document')
		await vi.advanceTimersByTimeAsync(0)
		await loading
	})
})
