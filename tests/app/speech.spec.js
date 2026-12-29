import { screen, waitFor, within } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

describe('silent mode of an iPhone', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
		vi.restoreAllMocks()
		delete navigator.audioSession
	})

	const openOn = async (userAgent) => {
		const played = []
		vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
		vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:silence') // the real one does not take a Blob of the test browser
		vi.stubGlobal('Audio', class {
			play() {
				played.push({ session: navigator.audioSession.type, spokenBefore: spoken.length })
				return Promise.reject(new Error('NotAllowedError'))
			}
		})
		navigator.audioSession = { type: 'auto' }
		seedAccount({ cards: { dog: {} }, profiles })
		const { user } = await openApp({ page: 'Library' })
		await screen.findByText('dog')
		expect(navigator.audioSession.type).toBe('auto') // music of the user goes on until the first word
		await listen(user, 'dog')
		await waitFor(() => expect(spoken).toMatchObject([{ text: 'dog' }]))
		return played
	}

	it('does not mute the words: the sound of a player starts before the speech', async () => {
		expect(await openOn('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)')).toEqual([{ session: 'playback', spokenBefore: 0 }])
	})

	it('changes nothing on other devices', async () => {
		expect(await openOn('Mozilla/5.0 (Linux; Android 16) Chrome/140 Mobile')).toEqual([])
		expect(navigator.audioSession.type).toBe('auto')
	})
})
