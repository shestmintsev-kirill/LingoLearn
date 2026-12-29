import { screen, waitFor, within } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'
import { button, click, daysAgo, makeProfile, openApp, seedAccount } from '../support/app'
import { spoken } from '../support/browser'

const profiles = {
	default: makeProfile({ currentVoice: { label: 'Anna (en-GB)', index: 0 }, rate: 0.7 }),
	italian: makeProfile({ name: 'Italian', lang: 'it', createdAt: '2026-01-01', currentVoice: { label: 'Removed voice (it-IT)', index: 9 } })
}
const listen = async (user, word) => {
	const card = (await screen.findByText(word)).closest('.card-item')
	await user.click(within(card).getByRole('button', { name: 'Listen' }))
}

describe('reading aloud', () => {
	it('uses the voice and speed of the profile', async () => {
		seedAccount({ cards: { dog: {} }, profiles })
		const { user } = await openApp({ page: 'Library' })
		await listen(user, 'dog')
		await waitFor(() => expect(spoken).toEqual([{ text: 'dog', voice: 'Anna', rate: 0.7 }]))
	})

	it('takes another voice of the same language when the saved one is gone', async () => {
		seedAccount({ cards: { casa: { profileId: 'italian' } }, profiles, activeProfileId: 'italian' })
		const { user } = await openApp({ page: 'Library' })
		await listen(user, 'casa')
		await waitFor(() => expect(spoken).toMatchObject([{ text: 'casa', voice: 'Carla' }]))
	})

	it('stops at the second press', async () => {
		seedAccount({ cards: { dog: {} }, profiles })
		const { user } = await openApp({ page: 'Library' })
		await listen(user, 'dog')
		await click(user, 'Stop')
		await button('Listen')
		expect(spoken).toHaveLength(1)
	})
})

describe('words read by themselves', () => {
	const words = () => spoken.map(({ text }) => text).filter((text) => text.trim())
	const due = { level: 4, date: daysAgo(30), stability: 10, difficulty: 5 }
	const answer = async (user) => {
		await click(user, 'Show answer')
		await click(user, 'Got it')
		await button('Show answer')
	}

	it('are all cards of a session, each when it appears', async () => {
		seedAccount({ cards: { dog: due, cat: due }, profiles: { default: makeProfile() } })
		const { user } = await openApp()
		await click(user, 'Start')
		await waitFor(() => expect(words()).toHaveLength(1))
		await answer(user)
		await waitFor(() => expect(words().sort()).toEqual(['cat', 'dog']))
	})

	it('wait for the answer when the card starts with the translation', async () => {
		seedAccount({ cards: { dog: due }, profiles: { default: makeProfile({ typeAnswers: true }) } })
		const { user } = await openApp()
		await click(user, 'Start')
		await button('Show answer')
		expect(words()).toEqual([])
		await click(user, 'Show answer')
		await waitFor(() => expect(words()).toEqual(['dog']))
	})

	it('are silent when it is turned off', async () => {
		seedAccount({ cards: { dog: due, cat: due }, profiles: { default: makeProfile({ autoPlay: false }) } })
		const { user } = await openApp()
		await click(user, 'Start')
		await answer(user)
		await click(user, 'Listen')
		await waitFor(() => expect(words()).toHaveLength(1)) // only the button
	})
})
