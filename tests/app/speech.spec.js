import { screen, waitFor, within } from '@testing-library/dom'
import { Platform } from 'quasar'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { button, click, daysAgo, makeProfile, openApp, readSettings, seedAccount } from '../support/app'
import { breakSpeaking, russianPhoneVoices, spoken } from '../support/browser'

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

	it('keeps the saved voice of another device when something else is changed', async () => {
		const saved = { label: 'Daniel (en-GB)', index: 3 }
		seedAccount({ cards: { dog: {} }, profiles: { default: makeProfile({ currentVoice: saved, showExamples: true }) } })
		const { user } = await openApp({ page: 'Settings' })
		await user.click(await screen.findByRole('switch', { name: /example/i }))
		await waitFor(() => expect(readSettings().profiles.default.showExamples).toBe(false))
		expect(readSettings().profiles.default.currentVoice).toEqual(saved)
	})

	it.each([
		['German', 'de', 'Franz'],
		['Spanish', 'es', 'Gloria']
	])('reads in %s once the language is chosen in the settings', async (language, lang, voice) => {
		seedAccount({ cards: { dog: {} } })
		const { user } = await openApp({ page: 'Settings' })
		await user.click(await screen.findByLabelText('Language'))
		await user.click(await screen.findByRole('option', { name: language }))
		await waitFor(() => expect(readSettings().profiles.default.lang).toBe(lang))
		await click(user, 'Listen')
		expect(spoken.at(-1)).toMatchObject({ voice })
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

it('a word can be read again at once after its reading broke off', async () => {
	seedAccount({ cards: { dog: {} }, profiles })
	const { user } = await openApp({ page: 'Library' })
	await listen(user, 'dog')
	await button('Stop')
	breakSpeaking()
	await click(user, 'Listen')
	await waitFor(() => expect(spoken).toHaveLength(2))
})

it('the pitch stays within what browsers can do, also when more was saved before', async () => {
	seedAccount({ cards: { dog: {} }, profiles: { default: makeProfile({ pitch: 3 }) } })
	await openApp({ page: 'Settings' })
	const slider = await screen.findByRole('slider', { name: 'Pitch' })
	expect(slider.getAttribute('aria-valuemax')).toBe('2')
	expect(slider.getAttribute('aria-valuenow')).toBe('2')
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

describe('the list of voices', () => {
	afterEach(() => vi.restoreAllMocks())

	it('has English names and no joke or robot voices on a phone in Russian', async () => {
		vi.spyOn(window.speechSynthesis, 'getVoices').mockReturnValue(russianPhoneVoices)
		seedAccount({ cards: { dog: {} } })
		const { user } = await openApp({ page: 'Settings' })
		await user.click(await screen.findByLabelText('Speaker'))
		const names = (await screen.findAllByRole('option')).map(({ textContent }) => textContent)
		expect(names).toEqual(['Daniel (en-GB)', 'Samantha (en-US)', 'Samantha (Enhanced) (en-US)'])
	})

	it('finds the voice saved under its Russian name', async () => {
		vi.spyOn(window.speechSynthesis, 'getVoices').mockReturnValue(russianPhoneVoices)
		seedAccount({ cards: { dog: {} }, profiles: { default: makeProfile({ currentVoice: { label: 'Саманта (en-US)', index: 1 } }) } })
		const { user } = await openApp({ page: 'Library' })
		await listen(user, 'dog')
		await waitFor(() => expect(spoken).toMatchObject([{ voice: 'Саманта' }]))
	})

	it('has no robots in Chrome, where the language is a part of the name', async () => {
		const chromeVoices = ['Samantha', 'Eddy (English (US))', 'Bad News'].map((name) => ({ name, lang: 'en-US', voiceURI: name }))
		vi.spyOn(window.speechSynthesis, 'getVoices').mockReturnValue(chromeVoices)
		seedAccount({ cards: { dog: {} } })
		const { user } = await openApp({ page: 'Settings' })
		await user.click(await screen.findByLabelText('Speaker'))
		expect(await screen.findAllByRole('option')).toHaveLength(1)
	})

	it('opens on a phone under the field, not in a dialog that moves the screen', async () => {
		vi.spyOn(Platform.is, 'mobile', 'get').mockReturnValue(true)
		seedAccount({ cards: { dog: {} } })
		const { user } = await openApp({ page: 'Settings' })
		await user.click(await screen.findByLabelText('Speaker'))
		await screen.findAllByRole('option')
		expect(screen.queryByRole('dialog')).toBeNull()
	})
})
