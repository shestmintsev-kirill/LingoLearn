import { screen, waitFor } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'
import { button, cardsPath, click, confirmIn, daysAgo, listCards, makeProfile, openApp, readCard, seedAccount, setConnection } from '../support/app'
import { fakeDb } from '../support/fakeFirestore'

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
