import { screen, waitFor, within } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'
import { button, cardsPath, click, confirmIn, daysAgo, listCards, makeProfile, openApp, openTab, readCard, readStats, seedAccount, setConnection } from '../support/app'
import { fakeDb } from '../support/fakeFirestore'
import { getDayKey } from '@/helpers/cardSchedule'

const shownCard = () => document.querySelector('.study-flashcard__main').textContent
const start = async (user) => {
	await click(user, 'Start')
	await button('Show answer')
}
const answer = async (user, name) => {
	await click(user, 'Show answer')
	await click(user, name)
	await waitFor(() => expect(screen.queryByRole('button', { name })).toBeNull())
}
const due = { level: 4, date: daysAgo(30), stability: 10, difficulty: 5, isLapsed: false }

describe('study session', () => {
	it('starts with the most forgotten card, not with the first one in the account', async () => {
		seedAccount({ cards: { dog: { ...due, date: daysAgo(12) }, cat: { ...due, date: daysAgo(200) }, sun: { ...due, date: daysAgo(60) } } })
		const { user } = await openApp()
		await start(user)
		expect(shownCard()).toBe('cat')
	})

	it('learns a card after two correct answers', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)

		await answer(user, 'Got it')
		expect(readCard('dog').level).toBe(4)

		await answer(user, 'Got it')
		await screen.findByText('Session complete')
		expect(readCard('dog')).toMatchObject({ level: 5, isLapsed: false })
		expect(readCard('dog').stability).toBeGreaterThan(10)
		expect(Date.now() - new Date(readCard('dog').date)).toBeLessThan(60 * 1000)
	})

	it('takes one level for a mistake, however many there are in the session', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)

		await answer(user, 'Again')
		expect(readCard('dog')).toMatchObject({ level: 3, isLapsed: true })
		const { stability } = readCard('dog')
		expect(stability).toBeLessThan(10)

		await answer(user, 'Again')
		await answer(user, 'Got it')
		await answer(user, 'Again')
		expect(readCard('dog').level).toBe(3)

		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await screen.findByText('Session complete')
		expect(readCard('dog')).toMatchObject({ level: 4, isLapsed: false, stability })
	})

	it('undoes a mistake completely and shows the same card with its answer', async () => {
		seedAccount({ cards: { dog: due, cat: due } })
		const { user } = await openApp()
		await start(user)
		const id = shownCard()
		const before = readCard(id)

		await answer(user, 'Again')
		expect(readCard(id)).not.toEqual(before)

		await click(user, 'Undo last answer')
		await button('Got it')
		expect(shownCard()).toBe(`${id} translation`)
		expect(readCard(id)).toEqual(before)
	})

	it('undoes the answer that completed the session', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)
		const before = readCard('dog')
		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await screen.findByText('Session complete')

		await click(user, 'Undo last answer')
		await button('Got it')
		expect(readCard('dog')).toEqual(before)
	})

	it('continues an unfinished session after the app is opened again', async () => {
		seedAccount({ cards: { dog: due, cat: due } })
		const { user } = await openApp()
		await start(user)
		const first = shownCard()
		await answer(user, 'Got it')
		expect(shownCard()).not.toBe(first) // not twice in a row
		await answer(user, 'Got it')
		await answer(user, 'Got it') // one of the two is learned

		const reopened = await openApp()
		await click(reopened.user, 'Continue: 1 of 2 done')
		await answer(reopened.user, 'Got it')
		await screen.findByText('Session complete')
		expect(listCards().map(({ level }) => level)).toEqual([5, 5])
	})

	it('takes only as many cards as chosen and offers the rest afterwards', async () => {
		seedAccount({ cards: Object.fromEntries(Array.from({ length: 7 }, (_, index) => [`word${index}`, {}])) })
		const { user } = await openApp()
		await user.click(await screen.findByRole('button', { name: /^Session/ }))
		await confirmIn(user, '5')
		await start(user)

		await screen.findByText('0/5')
		for (let i = 0; i < 10; i++) await answer(user, 'Got it')
		await screen.findByText(/5 cards done\.\s+2 still to learn\./)
		expect(listCards().filter(({ level }) => level === 2)).toHaveLength(5)
	})

	it('goes on without a connection and sends the answers later', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)
		setConnection(false)
		await screen.findByText('Offline. Changes will be sent later.')

		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await screen.findByText('Session complete')
		expect(readCard('dog').level).toBe(5)
	})

	it('goes to the next card when the shown one is deleted', async () => {
		seedAccount({ cards: { dog: due, cat: due } })
		const { user } = await openApp()
		await start(user)
		const id = shownCard()
		const other = id === 'dog' ? 'cat' : 'dog'

		await click(user, 'Delete')
		await confirmIn(user, 'Delete')
		await waitFor(() => expect(shownCard()).toBe(other))
		expect(listCards().map((card) => card.id)).toEqual([other])
		await screen.findByText('0/1')
	})

	it('skips a card learned on another device', async () => {
		seedAccount({ cards: { dog: due, cat: due } })
		const { user } = await openApp()
		await start(user)
		const id = shownCard()

		fakeDb.seed({ [`${cardsPath}/${id}`]: { ...readCard(id), level: 9, date: daysAgo(0), stability: 90 } })
		await waitFor(() => expect(shownCard()).toBe(id === 'dog' ? 'cat' : 'dog'))
		await screen.findByText('1/2')
	})

	it('gets shorter when its cards are deleted on another device', async () => {
		seedAccount({ cards: { dog: due, cat: due, sun: due } })
		const { user } = await openApp()
		await start(user)
		await answer(user, 'Got it')
		await screen.findByText('0/3')
		const [, other] = ['dog', 'cat', 'sun'].filter((id) => id !== shownCard())
		fakeDb.remove(`${cardsPath}/${other}`)
		await screen.findByText('0/2')
	})

	it('keeps no words on the device, only what is left to learn', async () => {
		seedAccount({ cards: { a1: { ...due, word: 'dog', translate: 'собака' }, a2: { ...due, word: 'cat', translate: 'кошка' } } })
		const { user } = await openApp()
		await start(user)
		await answer(user, 'Again')
		await answer(user, 'Got it')
		const saved = localStorage.getItem('processedCards_u1')
		expect(JSON.parse(saved).sessionCardIds).toHaveLength(2)
		expect(saved).not.toMatch(/dog|cat|собака|кошка/)
	})

	it('goes back to the start screen when the only card is deleted', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)
		await click(user, 'Delete')
		await confirmIn(user, 'Delete')
		await screen.findByText('No cards yet')
	})

	it('completes and does not take other cards when its last one is deleted', async () => {
		localStorage.setItem('processedCards_u1', JSON.stringify({ sessionCardIds: ['dog'] }))
		seedAccount({ cards: { dog: due, cat: due } })
		const { user } = await openApp()
		await click(user, /^Continue/)
		await click(user, 'Delete')
		await confirmIn(user, 'Delete')
		await screen.findByText('Session complete')
		await button('Learn more')
	})

	it('can be done with the keyboard', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)
		document.activeElement.blur()

		await user.keyboard('{ArrowRight}') // the answer is not open yet
		expect(shownCard()).toBe('dog')

		await user.keyboard(' ')
		await button('Got it')
		await user.keyboard('{ArrowLeft}')
		await waitFor(() => expect(readCard('dog').level).toBe(3))
	})

	it('asks both sides of a card when the sides are shuffled', async () => {
		seedAccount({ cards: { dog: due }, profiles: { default: makeProfile({ withShuffle: true }) } })
		const { user } = await openApp()
		await start(user)

		const first = shownCard()
		await answer(user, 'Got it')
		expect([first, shownCard()].sort()).toEqual(['dog', 'dog translation'])
	})

	it('is not reopened by the back button', async () => {
		seedAccount({ cards: { dog: due } })
		const { user, router } = await openApp()
		await start(user)
		await click(user, 'Close session')
		await button(/^Continue/)

		const navigation = new Promise((resolve) => router.afterEach(resolve))
		router.back()
		await navigation
		expect(router.currentRoute.value.query.page).not.toBe('Cards')
	})
})

describe('end of a session', () => {
	const mistakes = () => [...document.querySelectorAll('.mistakes__word')].map((element) => element.textContent)

	it('shows the words that were forgotten, also after the app was closed', async () => {
		seedAccount({ cards: { dog: due, cat: due } })
		const { user } = await openApp()
		await start(user)
		const forgotten = shownCard()
		await answer(user, 'Again')

		const reopened = await openApp()
		await click(reopened.user, /^Continue/)
		for (let i = 0; i < 4; i++) await answer(reopened.user, 'Got it')
		await screen.findByText('Session complete')
		expect(mistakes()).toEqual([forgotten])
	})

	it('has no list without mistakes, an undone one does not count', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)
		await answer(user, 'Again')
		await click(user, 'Undo last answer')
		await click(user, 'Got it')
		await answer(user, 'Got it')
		await screen.findByText('Session complete')
		expect(mistakes()).toEqual([])
	})
})

describe('activity', () => {
	const dayKey = (days) => getDayKey(new Date(daysAgo(days)))
	const today = () => readStats().map(({ days }) => days[dayKey(0)]).find(Boolean)
	/** As if another device did it */
	const countDay = (days, counts) => {
		const path = `users/u1/stats/${dayKey(days).slice(0, 4)}`
		fakeDb.seed({ [path]: { days: { ...fakeDb.read(path)?.days, [dayKey(days)]: counts } } })
	}

	it('counts learned cards and mistakes, and takes an undone answer back', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)
		await answer(user, 'Again')
		await answer(user, 'Got it')
		expect(readStats()).toEqual([])
		await answer(user, 'Got it')
		await screen.findByText('1-day streak')
		expect(today()).toEqual({ default: { done: 1, mistakes: 1 } })

		await click(user, 'Undo last answer')
		await waitFor(() => expect(today()).toEqual({ default: { done: 0, mistakes: 0 } }))
		await click(user, 'Got it')
		await screen.findByText('Session complete')
		expect(today()).toEqual({ default: { done: 1, mistakes: 1 } })
	})

	it('adds to what another device has counted and continues the streak', async () => {
		seedAccount({ cards: { dog: due } })
		countDay(1, { italian: { done: 4 } })
		countDay(2, { default: { done: 2 } })
		const { user } = await openApp()
		await button('Activity, streak: 2 days')
		await start(user)
		await answer(user, 'Got it')
		countDay(0, { default: { done: 5 } })
		await answer(user, 'Got it')
		await screen.findByText('3-day streak')
		expect(today()).toEqual({ default: { done: 6 } })

		await click(user, 'Done')
		await click(user, 'Activity, streak: 3 days')
		const sheet = within(await screen.findByRole('dialog'))
		expect(sheet.getByText('7 days').nextElementSibling.textContent).toBe('12')
	})

	it('is saved without a connection and does not hold up the session', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await start(user)
		setConnection(false)
		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await screen.findByText('Session complete')
		expect(today()).toEqual({ default: { done: 1 } })
	})
})

describe('typing', () => {
	const typing = { default: makeProfile({ typeAnswers: true }) }
	const type = async (user, text) => {
		await user.type(await screen.findByRole('textbox', { name: 'Type the word' }), text)
	}

	it('is chosen on the start screen, asks for the word and only suggests the answer', async () => {
		seedAccount({ cards: { dog: due } })
		const { user } = await openApp()
		await click(user, /^How to study/)
		await user.click(await screen.findByText('Typing'))
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
		await start(user)
		expect(shownCard()).toBe('dog translation')

		await type(user, 'cat dog{Enter}') // a space is a space here, not "show the answer"
		await screen.findByText('Not quite')
		await screen.findByText('You typed: cat dog')
		expect(shownCard()).toBe('dog')
		expect(readCard('dog').level).toBe(4) // nothing is saved until a button is pressed

		await click(user, 'Got it')
		await type(user, 'Dog')
		await click(user, 'Check')
		await screen.findByText('Correct')
		await click(user, 'Got it')
		await screen.findByText('Session complete')
		expect(readCard('dog').level).toBe(5)
	})

	it('a tap on the card does not give the word away, the button does', async () => {
		seedAccount({ cards: { dog: due }, profiles: typing })
		const { user } = await openApp()
		await start(user)
		await user.click(document.querySelector('.study-flashcard__main'))
		expect(shownCard()).toBe('dog translation')
		await click(user, 'Show answer')
		await button('Got it')
		expect(shownCard()).toBe('dog')
		expect(screen.queryByRole('status')).toBeNull()
	})

	it('knows that another card has the same translation', async () => {
		seedAccount({ cards: { big: { ...due, translate: 'большой' }, large: { ...due, date: daysAgo(0), translate: 'большой' } }, profiles: typing })
		const { user } = await openApp()
		await start(user)
		await type(user, 'large{Enter}')
		await screen.findByText(/Also fits/)
	})
})

it('hard cards are in the list of cards, the hardest first', async () => {
	seedAccount({ cards: { dog: due, cat: { ...due, difficulty: 8 }, bird: { ...due, difficulty: 9.5 }, fish: { ...due, difficulty: 9, stability: 60 } } })
	const { user } = await openApp()
	await openTab(user, 'Cards')
	await click(user, 'Hard')
	await screen.findByText('2 cards')
	expect([...document.querySelectorAll('.card-item__word')].map((element) => element.textContent)).toEqual(['bird', 'cat'])
})

describe('practice of hard cards', () => {
	const hard = { ...due, date: daysAgo(0), difficulty: 9, stability: 5 }
	const openPractice = async (user, name) => {
		await openTab(user, 'Cards')
		await click(user, 'Hard')
		await click(user, name)
		await screen.findByText('Practice: levels stay the same')
	}

	it('repeats them before they are due and changes neither cards nor statistics', async () => {
		seedAccount({ cards: { dog: hard, cat: hard, bird: { ...due, difficulty: 5 } } })
		const before = listCards()
		const { user } = await openApp()
		await openPractice(user, 'Practice 2 cards')
		const forgotten = shownCard()
		await answer(user, 'Again')
		for (let i = 0; i < 4; i++) await answer(user, 'Got it')

		await screen.findByText('Practice complete')
		expect([...document.querySelectorAll('.mistakes__word')].map((element) => element.textContent)).toEqual([forgotten])
		expect(listCards()).toEqual(before)
		expect(readStats()).toEqual([])

		await click(user, 'Undo last answer')
		await click(user, 'Got it')
		await screen.findByText('Practice complete')
		expect(listCards()).toEqual(before)
		await click(user, 'Done')
		await button('Practice 2 cards')
	})

	it('goes on with the rest of a long list', async () => {
		localStorage.setItem('studySessionSize_u1', '1')
		seedAccount({ cards: { dog: hard, cat: hard } })
		const { user } = await openApp()
		await openPractice(user, 'Practice 1 card')
		const first = shownCard()
		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await click(user, 'Practice more')
		await button('Show answer')
		expect([first, shownCard()].sort()).toEqual(['cat', 'dog'])
		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await screen.findByText('Practice complete')
		expect(screen.queryByRole('button', { name: 'Practice more' })).toBeNull()
	})

	it('does not offer more when the only other card was deleted', async () => {
		seedAccount({ cards: { dog: hard, cat: hard } })
		const { user } = await openApp()
		await openPractice(user, 'Practice 2 cards')
		await click(user, 'Delete')
		await confirmIn(user, 'Delete')
		await screen.findByText('0/1')
		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await screen.findByText('Practice complete')
		expect(screen.queryByRole('button', { name: 'Practice more' })).toBeNull()
	})

	it('leaves an unfinished session as it was, and that session saves answers again', async () => {
		seedAccount({ cards: { dog: due, cat: hard } })
		const { user } = await openApp()
		await start(user)
		await answer(user, 'Got it')
		await click(user, 'Close session')

		await openPractice(user, 'Practice 1 card')
		await answer(user, 'Got it')
		await answer(user, 'Got it')
		await click(user, 'Done')

		await openTab(user, 'Learn')
		await click(user, /^Continue/)
		await button('Show answer')
		expect(shownCard()).toBe('dog')
		await answer(user, 'Got it')
		await screen.findByText('Session complete')
		expect(readCard('dog').level).toBe(5)
		expect(readCard('cat').level).toBe(4)
	})

	it('stays a practice after a reload', async () => {
		seedAccount({ cards: { dog: due, cat: hard } })
		sessionStorage.setItem('practiceCardIds', JSON.stringify(['cat'])) // a reload does not close the screen first
		const { user } = await openApp({ page: 'Cards' })
		await screen.findByText('Practice: levels stay the same')
		expect(shownCard()).toBe('cat')
		await answer(user, 'Again')
		expect(readCard('cat').level).toBe(4)
	})
})
