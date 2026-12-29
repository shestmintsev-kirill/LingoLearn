import { screen, waitFor } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { button, cardsPath, click, confirmIn, listCards, makeProfile, openApp, readSettings, seedAccount, setConnection, settingsPath, testUser } from '../support/app'
import * as auth from '../support/fakeAuth'
import { fakeDb } from '../support/fakeFirestore'

const { email } = testUser

describe('first login', () => {
	it('gives a new account a welcome card and a profile', async () => {
		await openApp()
		await button('Start')
		expect(listCards()).toMatchObject([{ word: 'Hello', level: 1 }])
		expect(readSettings()).toMatchObject({ legacyMigrated: true, activeProfileId: 'default', profiles: { default: { name: 'English', lang: 'en' } } })
	})

	it('takes over cards and settings saved under the email, but only once', async () => {
		fakeDb.seed({
			[`${email}/old1`]: { word: 'ciao', translate: 'привет', level: 7 },
			[`${email}/old2`]: { word: 'casa', translate: 'дом', level: 1 },
			[`settings/${email}`]: { lang: 'it', rate: 1.5 }
		})
		await openApp()
		await button('Start')
		expect(listCards()).toEqual([
			{ id: 'old1', word: 'ciao', translate: 'привет', level: 7 },
			{ id: 'old2', word: 'casa', translate: 'дом', level: 1 }
		])
		expect(readSettings().profiles.default).toMatchObject({ name: 'Italian', lang: 'it', rate: 1.5 })

		fakeDb.remove(`${cardsPath}/old1`)
		await openApp()
		await button('Start')
		expect(listCards().map(({ id }) => id)).toEqual(['old2'])
	})

	it('on another device does not take them over again', async () => {
		fakeDb.seed({ [`${email}/old1`]: { word: 'ciao', translate: 'привет', level: 7 } })
		fakeDb.seed({ [settingsPath]: { legacyMigrated: true }, [`${cardsPath}/dog`]: { word: 'dog', translate: 'собака', level: 1 } }, { isCached: false })
		await openApp()
		await button('Start')
		expect(listCards().map(({ word }) => word)).toEqual(['dog'])
	})

	it('does not touch cards of an email that is not confirmed', async () => {
		fakeDb.seed({ [`${email}/secret`]: { word: 'secret', translate: 'тайна', level: 7 } })
		await openApp({ user: { ...testUser, emailVerified: false } })
		await button('Start')
		expect(listCards().map(({ word }) => word)).toEqual(['Hello'])
	})

	it('without a connection does not take the account for an empty one', async () => {
		fakeDb.seed({ [settingsPath]: { legacyMigrated: true }, [`${cardsPath}/dog`]: { word: 'dog', translate: 'собака', level: 1 } }, { isCached: false })
		setConnection(false)
		const { user } = await openApp()
		await screen.findByText('Could not load your cards')

		setConnection(true)
		await click(user, 'Try again')
		await button('Start')
		expect(listCards().map(({ word }) => word)).toEqual(['dog'])
	})
})

it('opens offline when the cards are already on the device', async () => {
	seedAccount({ cards: { dog: {} }, profiles: { default: makeProfile({ name: 'My words' }) } })
	setConnection(false)
	await openApp()
	await screen.findByText('My words')
	await button('Start')
})

describe('login form', () => {
	const fillIn = async (user, password) => {
		await user.type(await screen.findByLabelText('Email'), ` ${email} `)
		await user.type(screen.getByLabelText('Password'), password)
	}

	it('logs in with an email', async () => {
		auth.signInWithEmailAndPassword.mockImplementationOnce(async () => {
			auth.currentUser.value = testUser
		})
		seedAccount({ cards: { dog: {} } })
		const { user } = await openApp({ user: null })
		await fillIn(user, 'secret123{Enter}')
		await button('Start')
		expect(auth.signInWithEmailAndPassword).toHaveBeenCalledWith(expect.anything(), email, 'secret123')
	})

	it('explains why the login failed', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		auth.signInWithEmailAndPassword.mockRejectedValueOnce({ code: 'auth/invalid-credential' })
		const { user } = await openApp({ user: null })
		await fillIn(user, 'secret123{Enter}')
		await screen.findByText('Invalid email or password')
	})

	it('does not send a password that is too short', async () => {
		const { user } = await openApp({ user: null })
		await fillIn(user, '123{Enter}')
		await screen.findByText('Password must be at least 6 characters')
		expect(auth.signInWithEmailAndPassword).not.toHaveBeenCalled()
	})

	it('registers and asks to confirm the email', async () => {
		auth.createUserWithEmailAndPassword.mockResolvedValueOnce({ user: testUser })
		const { user } = await openApp({ user: null })
		await click(user, 'Register')
		await fillIn(user, 'secret123{Enter}')
		await screen.findByText(/Check your inbox to verify your email/)
		expect(auth.sendEmailVerification).toHaveBeenCalledWith(testUser)
	})
})

describe('logout', () => {
	const logout = async () => {
		vi.stubGlobal('location', { href: location.href, pathname: '/', search: '', hash: '', reload: vi.fn() })
		const { user } = await openApp({ page: 'Settings' })
		await click(user, 'Log out')
		await confirmIn(user, 'Log out')
		await waitFor(() => expect(auth.signOut).toHaveBeenCalled())
	}

	it('leaves no cards on the device', async () => {
		seedAccount({ cards: { dog: {} } })
		await logout()
		expect(fakeDb.isCached(`${cardsPath}/dog`)).toBe(false)
	})

	it('keeps the cards on the device while there are changes to send', async () => {
		seedAccount({ cards: { dog: {} } })
		setConnection(false)
		await logout()
		expect(fakeDb.isCached(`${cardsPath}/dog`)).toBe(true)
	})
})

describe('when the server refuses to send the cards', () => {
	it('the account does not look empty and can be loaded again', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		seedAccount({ cards: { dog: {} } })
		fakeDb.deny(cardsPath)
		const { user } = await openApp()
		await screen.findByText('Could not load your cards')
		expect(screen.queryByRole('navigation')).toBeNull()

		fakeDb.allow(cardsPath)
		await click(user, 'Try again')
		await screen.findByText('1 total')
	})

	it('the shown cards stay and new changes come by themselves later', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		seedAccount({ cards: { dog: {} } })
		await openApp()
		await screen.findByText('1 total')

		fakeDb.deny(cardsPath)
		await screen.findByText('Cards are not syncing, trying again')
		await screen.findByText('1 total')

		fakeDb.allow(cardsPath)
		fakeDb.seed({ [`${cardsPath}/cat`]: { word: 'cat', translate: 'кот', level: 1 } })
		await screen.findByText('2 total')
	})
})
