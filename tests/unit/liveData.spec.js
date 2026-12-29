import { beforeEach, expect, it, vi } from 'vitest'
import { subscribe } from '@/helpers/liveData'
import { fakeDb } from '../support/fakeFirestore'

const path = 'settings/u1'

beforeEach(() => {
	vi.useFakeTimers()
	vi.spyOn(console, 'warn').mockImplementation(() => {})
	fakeDb.seed({ [path]: { lang: 'en' } })
})

it('goes on after an error, but asks the server less and less often', async () => {
	const seen = []
	const onError = vi.fn()
	subscribe({ path }, (snapshot) => seen.push(snapshot.data().lang), onError)
	await vi.advanceTimersByTimeAsync(0)

	fakeDb.deny(path)
	await vi.advanceTimersByTimeAsync(10 * 60 * 1000)
	expect(onError.mock.calls.length).toBeGreaterThan(5)
	expect(onError.mock.calls.length).toBeLessThan(20)

	fakeDb.allow(path)
	fakeDb.seed({ [path]: { lang: 'it' } })
	await vi.advanceTimersByTimeAsync(60 * 1000)
	fakeDb.seed({ [path]: { lang: 'fr' } })
	expect(seen).toEqual(['en', 'it', 'fr'])
})

it('stops for good, even while it waits to try again', async () => {
	const onNext = vi.fn()
	const stop = subscribe({ path }, onNext)
	fakeDb.deny(path)
	stop()
	fakeDb.allow(path)
	await vi.advanceTimersByTimeAsync(5 * 60 * 1000)
	expect(onNext).not.toHaveBeenCalled()
})
