import { screen, waitFor, within } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'
import { button, click, makeProfile, openApp, seedAccount } from '../support/app'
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
