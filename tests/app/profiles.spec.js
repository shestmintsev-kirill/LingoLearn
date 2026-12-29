import { screen, waitFor, within } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'
import { button, click, confirmIn, dialog, listCards, makeProfile, openApp, openTab, readSettings, seedAccount, settingsPath } from '../support/app'
import { fakeDb } from '../support/fakeFirestore'

const profiles = {
	default: makeProfile(),
	italian: makeProfile({ name: 'Italian', lang: 'it', createdAt: '2026-01-01', rate: 0.5 })
}
const cards = { dog: {}, cat: {}, casa: { profileId: 'italian' } }
const words = () => listCards().map(({ word }) => word)

const openMenu = async (user) => {
	await click(user, 'Switch profile')
	await screen.findByText('Add profile')
}
const openProfile = async (user, name) => {
	await openMenu(user)
	const item = screen.getAllByText(name).map((element) => element.closest('.q-item')).find(Boolean)
	await user.click(within(item).getByRole('button', { name: 'Edit profile' }))
	return dialog()
}

describe('profiles', () => {
	it('have their own cards', async () => {
		seedAccount({ cards, profiles })
		const { user } = await openApp()
		await screen.findByText('2 total')

		await openMenu(user)
		await user.click(screen.getByText('Italian'))
		await screen.findByText('1 total')
		expect(readSettings().activeProfileId).toBe('italian')
	})

	it('new cards go to the created profile', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		await openMenu(user)
		await user.click(screen.getByText('Add profile'))
		const form = await dialog()
		await user.type(form.getByLabelText('Name *'), ' Français ')
		await user.click(form.getByLabelText('Language you learn'))
		await user.click(await screen.findByRole('option', { name: 'French' }))
		await user.click(form.getByRole('button', { name: 'Create' }))
		await screen.findByText('No cards yet')

		const { activeProfileId, profiles: saved } = readSettings()
		expect(saved[activeProfileId]).toMatchObject({ name: 'Français', lang: 'fr' })
		expect(saved.default.name).toBe('English')

		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
		await user.click((await screen.findAllByRole('button', { name: 'Add card' }))[0])
		const card = await dialog()
		await user.type(card.getByLabelText('Word *'), 'maison')
		await user.type(card.getByLabelText('Translation *'), 'дом')
		await user.click(card.getByRole('button', { name: 'Save' }))
		await screen.findByText('1 total')
		expect(listCards().at(-1)).toMatchObject({ word: 'maison', profileId: activeProfileId })
	})

	it('are deleted with their own cards only', async () => {
		// A card of an unknown profile is shown in the first one, but does not belong to it
		seedAccount({ cards: { ...cards, lost: { profileId: 'unknown' } }, profiles })
		const { user } = await openApp()
		await screen.findByText('3 total')
		const form = await openProfile(user, 'English')
		await user.click(form.getByRole('button', { name: 'Delete' }))
		await screen.findByText(/“English” and its cards .* will be deleted/)
		await user.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1))

		await screen.findByText('Profile deleted')
		expect(words()).toEqual(['casa', 'lost'])
		expect(Object.keys(readSettings().profiles)).toEqual(['italian'])
		expect(readSettings().activeProfileId).toBe('italian')
	})

	it('the only one cannot be deleted', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		const form = await openProfile(user, 'English')
		expect(form.queryByRole('button', { name: 'Delete' })).toBeNull()
	})
})

describe('changes from another device', () => {
	const changeSettings = (patch) => fakeDb.seed({ [settingsPath]: { ...readSettings(), ...patch } })

	it('a new profile takes its cards out of the first one, the open profile stays', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		await screen.findByText('3 total') // the Italian profile is not known yet

		changeSettings({ profiles, activeProfileId: 'italian' })
		await screen.findByText('2 total')
		await openMenu(user)
		await user.click(screen.getByText('Italian'))
		await screen.findByText('1 total')
	})

	it('settings of the open profile are not overwritten by the old ones', async () => {
		seedAccount({ cards, profiles })
		const { user } = await openApp()
		await openTab(user, 'Settings')
		await button(/^How to study\s*Word first/)

		changeSettings({ profiles: { ...profiles, default: makeProfile({ withShuffle: true }) } })
		await button(/^How to study\s*Both sides/)
		await new Promise((resolve) => setTimeout(resolve, 900)) // applied settings are not saved at first
		await user.click(screen.getByRole('switch', { name: /examples/i }))

		await waitFor(() => expect(readSettings().profiles.default.showExamples).toBe(false))
		expect(readSettings().profiles.default.withShuffle).toBe(true)
	})

	it('a session of a deleted profile is closed and does not touch the other profile', async () => {
		seedAccount({ cards, profiles, activeProfileId: 'italian' })
		const { user } = await openApp()
		await click(user, 'Start')
		await button('Close session')

		changeSettings({ profiles: { default: profiles.default }, activeProfileId: 'default' })
		await screen.findByText('This profile was deleted on another device')
		await button('Start') // not "Continue"
		await screen.findByText('3 total')
		expect(Object.keys(localStorage).filter((key) => key === 'processedCards_u1')).toEqual([])
	})
})

describe('settings', () => {
	it('are saved to the profile where they were changed', async () => {
		seedAccount({ cards, profiles })
		const { user } = await openApp()
		await button('Start')
		await new Promise((resolve) => setTimeout(resolve, 900)) // restored settings are not saved at first
		await click(user, /^How to study/)
		await user.click(await (await dialog()).findByText('Both sides'))
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
		// Switched before the delayed save
		await openMenu(user)
		await user.click(screen.getByText('Italian'))

		await waitFor(() => expect(readSettings().profiles.default.withShuffle).toBe(true))
		expect(readSettings().profiles.italian).toMatchObject({ withShuffle: false, rate: 0.5, lang: 'it' })
	})

	it('opening the app does not change them', async () => {
		seedAccount({ cards, profiles, activeProfileId: 'italian' })
		const before = readSettings()
		const { user } = await openApp()
		await button('Start')
		await openTab(user, 'Settings')
		await new Promise((resolve) => setTimeout(resolve, 1500))
		expect(readSettings()).toEqual(before)
	})
})

it('an unfinished session can be dropped without losing levels', async () => {
	seedAccount({ cards: { dog: { level: 1 } } })
	const { user } = await openApp()
	await click(user, 'Start')
	await click(user, 'Close session')
	await button(/^Continue/)
	await openTab(user, 'Settings')
	await user.click(await screen.findByText('Drop unfinished session'))
	await confirmIn(user, 'Drop')
	await screen.findByText('Session dropped')
	await openTab(user, 'Learn')
	await button('Start')
	expect(listCards()).toHaveLength(1)
})
