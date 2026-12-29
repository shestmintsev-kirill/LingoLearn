import { screen, waitFor } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { button, click, listCards, openApp, openTab, seedAccount } from '../support/app'
import * as auth from '../support/fakeAuth'
import { fakeDb } from '../support/fakeFirestore'

const stubLocation = () => {
	const assign = vi.fn()
	vi.stubGlobal('location', { href: location.href, pathname: '/', search: '', hash: '', assign })
	return assign
}
const openDemo = (options) => {
	sessionStorage.setItem('isDemo', 'true')
	return openApp({ user: null, ...options })
}
const demoCards = () => fakeDb.list('users/demo/cards')

describe('demo', () => {
	it('is opened from the login screen', async () => {
		const assign = stubLocation()
		const { user } = await openApp({ user: null })
		await click(user, 'Try without an account')
		expect(assign).toHaveBeenCalledWith('/')
		await openApp({ user: null })
		await button('Start')
		await screen.findByText('Demo: nothing is saved')
	})

	it('has cards to learn, hard words, topics and a streak to keep', async () => {
		const { user } = await openDemo()
		await button('Start')
		await button('Activity, streak: 8 days')
		await openTab(user, 'Cards')
		await click(user, 'Hard')
		await button('Practice 4 cards')
		await screen.findByText('Character')
	})

	it('can be studied like a usual account', async () => {
		const { user } = await openDemo()
		const getLevels = () => demoCards().reduce((sum, { level }) => sum + level, 0)
		await button('Start')
		const before = getLevels()
		await click(user, 'Start')
		await click(user, 'Show answer')
		await click(user, 'Again')
		await waitFor(() => expect(getLevels()).toBe(before - 1))
	})

	it('does not touch the account that is logged in on the device', async () => {
		seedAccount({ cards: { dog: {} } })
		const before = listCards()
		const { user } = await openDemo({ user: { uid: 'u1', email: 'user@example.test' } })
		await button('Start')
		await openTab(user, 'Settings')
		await screen.findByText('Demo')
		expect(screen.queryByText('user@example.test')).toBeNull()
		expect(listCards()).toEqual(before)
	})

	it('leaves no traces on the device and does not log out of the account', async () => {
		const assign = stubLocation()
		localStorage.setItem('processedCards_u1', '{}')
		const { user } = await openDemo()
		await click(user, 'Start')
		await click(user, 'Close session')
		expect(localStorage.getItem('processedCards_demo')).not.toBeNull()
		await click(user, 'Sign up')
		expect(assign).toHaveBeenCalledWith('/')
		expect(auth.signOut).not.toHaveBeenCalled()
		expect(Object.keys(localStorage).filter((key) => key.includes('demo'))).toEqual([])
		expect(localStorage.getItem('processedCards_u1')).toBe('{}')
		await openApp({ user: null })
		await button('Try without an account')
	})
})
