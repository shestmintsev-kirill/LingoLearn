import { screen, waitFor } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { button, cardsPath, click, confirmIn, dialog, listCards, makeProfile, openApp, readSettings, readStats, seedAccount, setConnection, settingsPath, testUser } from '../support/app'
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

	it('does not bring the welcome card back once it is deleted', async () => {
		await openApp()
		await button('Start')
		fakeDb.remove(`${cardsPath}/${listCards()[0].id}`)
		await openApp()
		await screen.findByText('No cards yet')
		expect(listCards()).toEqual([])
	})

	it('on another device does not add a welcome card to the existing ones', async () => {
		fakeDb.seed({ [settingsPath]: { legacyMigrated: true }, [`${cardsPath}/dog`]: { word: 'dog', translate: 'собака', level: 1 } }, { isCached: false })
		await openApp()
		await button('Start')
		expect(listCards().map(({ word }) => word)).toEqual(['dog'])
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

	it('lets the user choose a Google account every time', async () => {
		const { user } = await openApp({ user: null })
		await click(user, 'Continue with Google')
		const [, provider] = auth.signInWithPopup.mock.lastCall
		expect(provider.parameters).toEqual({ prompt: 'select_account' })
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

	it('leaves no words in unfinished sessions of any profile, the sessions can be continued', async () => {
		// As it was saved by the older versions
		const session = { sessionCardIds: ['dog'], refreshCardsIds: [{ id: 'dog', word: 'secret', isForgotten: true }], secondStepCardsIds: [], topic: '' }
		localStorage.setItem('processedCards_u1', JSON.stringify(session))
		localStorage.setItem('processedCards_u1_italian', JSON.stringify(session))
		seedAccount({ cards: { dog: {} } })
		await logout()
		const saved = ['processedCards_u1', 'processedCards_u1_italian'].map((key) => JSON.parse(localStorage.getItem(key)))
		expect(JSON.stringify(saved)).not.toContain('secret')
		saved.forEach((item) => expect(item).toMatchObject({ sessionCardIds: ['dog'], refreshCardsIds: [{ id: 'dog', isForgotten: true }] }))
	})

	it('keeps the cards on the device while there are changes to send', async () => {
		seedAccount({ cards: { dog: {} } })
		setConnection(false)
		await logout()
		expect(fakeDb.isCached(`${cardsPath}/dog`)).toBe(true)
	})
})

describe('deleting the account', () => {
	const seed = () => {
		seedAccount({ cards: Object.fromEntries(Array.from({ length: 510 }, (_, index) => [`word${index}`, {}])) })
		fakeDb.seed({ 'users/u1/stats/2026': { days: {} }, 'users/u2/cards/cat': { word: 'cat' }, 'settings/u2': {} })
	}
	const openDeletion = async ({ account = testUser } = {}) => {
		const reload = vi.fn()
		vi.stubGlobal('location', { href: location.href, pathname: '/', search: '', hash: '', reload })
		const { user } = await openApp({ page: 'Settings', user: account })
		await user.click(await screen.findByText('Delete account'))
		return { user, form: await dialog(), reload }
	}
	const submit = (user, form) => user.click(form.getByRole('button', { name: 'Delete account' }))

	it('removes everything of this account and nothing of others', async () => {
		seed()
		localStorage.setItem('processedCards_u1_italian', '{}')
		localStorage.setItem('processedCards_u2', '{}')
		let left
		auth.deleteUser.mockImplementationOnce(async () => {
			left = [listCards(), readStats(), readSettings()]
			auth.currentUser.value = null
		})
		const { user, form, reload } = await openDeletion()
		form.getByText(/510 cards/)
		await user.type(form.getByLabelText('Password'), 'secret123')
		await submit(user, form)

		await waitFor(() => expect(reload).toHaveBeenCalled())
		expect(auth.reauthenticateWithCredential).toHaveBeenCalledWith(testUser, { email, password: 'secret123' })
		expect(left).toEqual([[], [], undefined]) // the data goes before the login
		expect(readSettings()).toBeUndefined()
		expect(fakeDb.read('users/u2/cards/cat')).toEqual({ word: 'cat' })
		expect(fakeDb.read('settings/u2')).toEqual({})
		expect(fakeDb.isCached(`${cardsPath}/word1`)).toBe(false)
		expect(Object.keys(localStorage).filter((key) => key.startsWith('processedCards'))).toEqual(['processedCards_u2'])
	})

	it('asks a Google user to confirm with Google instead of a password', async () => {
		seed()
		const account = { ...testUser, providerData: [{ providerId: 'google.com' }] }
		const { user, form, reload } = await openDeletion({ account })
		expect(form.queryByLabelText('Password')).toBeNull()
		await submit(user, form)
		await waitFor(() => expect(reload).toHaveBeenCalled())
		expect(auth.reauthenticateWithPopup).toHaveBeenCalledWith(account, expect.anything())
		expect(listCards()).toEqual([])
	})

	it('loses nothing if the password is wrong', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		seed()
		auth.reauthenticateWithCredential.mockRejectedValueOnce({ code: 'auth/invalid-credential' })
		const { user, form } = await openDeletion()
		await user.type(form.getByLabelText('Password'), 'wrong123')
		await submit(user, form)
		await screen.findByText('Incorrect password')
		expect(listCards()).toHaveLength(510)
		expect(auth.deleteUser).not.toHaveBeenCalled()
	})

	it('keeps the login if the cards could not be deleted', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		seed()
		const { user, form, reload } = await openDeletion()
		await user.type(form.getByLabelText('Password'), 'secret123')
		auth.reauthenticateWithCredential.mockImplementationOnce(async () => setConnection(false))
		await submit(user, form)
		await screen.findByText(/The account was not deleted/)
		expect(auth.deleteUser).not.toHaveBeenCalled()
		expect(reload).not.toHaveBeenCalled()
		expect(listCards()).toHaveLength(510)
	})

	it('is not offered in the demo', async () => {
		sessionStorage.setItem('isDemo', 'true')
		await openApp({ page: 'Settings' })
		await screen.findByText('Your data')
		expect(screen.queryByText('Delete account')).toBeNull()
	})
})

it('what is stored about a user can be read before signing up', async () => {
	const { user } = await openApp({ user: null })
	await click(user, 'How your data is used')
	await (await dialog()).findByText(/Google Firebase/)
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
