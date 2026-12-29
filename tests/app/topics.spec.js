import { fireEvent, screen, waitFor, within } from '@testing-library/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { button, cardsPath, click, confirmIn, daysAgo, dialog, listCards, makeProfile, openApp, openTab, readCard, seedAccount } from '../support/app'
import { fakeDb } from '../support/fakeFirestore'

const later = { level: 5, date: daysAgo(0), stability: 30, difficulty: 5 }
const cards = {
	apple: { topics: ['food'] },
	bread: { topics: ['food', 'home'] },
	cheese: { topics: ['food'], ...later },
	desk: { topics: ['work'], ...later },
	dog: {}
}
const shownWords = () => [...document.querySelectorAll('.card-item__word')].map((element) => element.textContent)
const chooseTopic = async (user, name) => {
	await click(user, /^Topic/)
	const sheet = await dialog()
	await user.click(sheet.getByText(name))
	await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}
const learnCard = async (user) => {
	for (let i = 0; i < 2; i++) {
		await click(user, 'Show answer')
		await click(user, 'Got it')
		await waitFor(() => expect(screen.queryByRole('button', { name: 'Got it' })).toBeNull())
	}
}

describe('learning one topic', () => {
	it('takes only its cards that are due, and the choice is remembered', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		await chooseTopic(user, 'food')
		await openApp()
		expect((await screen.findByText('cards to learn')).previousSibling.textContent).toBe('2')

		await click(user, 'Start')
		await screen.findByText('0/2')
		await screen.findByText('Topic: food')
		expect(JSON.parse(localStorage.processedCards_u1).sessionCardIds.sort()).toEqual(['apple', 'bread'])
	})

	it('ends when the topic is learned, not all the cards', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		await chooseTopic(user, 'home')
		await click(user, 'Start')
		await learnCard(user)
		await screen.findByText(/Nothing left to learn in “home” for now/)
		expect(screen.queryByRole('button', { name: 'Learn more' })).toBeNull()
		expect(readCard('bread').level).toBe(2)
	})

	it('with nothing due tells when the next card comes and lets another topic be chosen', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		await chooseTopic(user, 'work')
		await screen.findByText('All caught up')
		await screen.findByText(/^Next card in \d+ d$/)
		expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()

		await click(user, 'All topics: 3 to learn')
		await button('Start')
		await button(/^Topic\s*All topics/)
	})

	it('the shortcut of the installed app never opens an empty session', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		await chooseTopic(user, 'work')
		await openApp({ page: 'Cards' })
		await screen.findByText('0/3')
	})

	it('an unfinished session of another topic can still be continued', async () => {
		seedAccount({ cards })
		const { user } = await openApp()
		await chooseTopic(user, 'food')
		await click(user, 'Start')
		await click(user, 'Close session')
		await button('Continue: 0 of 2 done')

		await chooseTopic(user, 'home')
		await button('Start')
		await click(user, 'food: continue: 0 of 2 done')
		await screen.findByText('0/2')
	})

	it('is not offered while there are no topics', async () => {
		seedAccount({ cards: { dog: {} } })
		await openApp()
		await button('Start')
		expect(screen.queryByRole('button', { name: /^Topic/ })).toBeNull()
	})
})

describe('topics of a card', () => {
	it('are saved even when Add was not pressed, in the known spelling', async () => {
		seedAccount({ cards })
		const { user } = await openApp({ page: 'Library' })
		await click(user, 'Add card')
		const form = await dialog()
		await user.type(form.getByLabelText('Word *'), 'cake')
		await user.type(form.getByLabelText('Translation *'), 'торт')
		await user.click(form.getByRole('button', { name: 'home' }))
		await user.type(form.getByLabelText('New topic'), ' FOOD ')
		await user.click(form.getByRole('button', { name: 'Save' }))
		await screen.findByText('6 cards')
		expect(listCards().at(-1).topics).toEqual(['home', 'food'])
	})

	it('can be changed alone, the progress stays', async () => {
		seedAccount({ cards: { cheese: cards.cheese } })
		const before = readCard('cheese')
		const { user } = await openApp({ page: 'Library' })
		await click(user, 'Card actions')
		await user.click(await screen.findByText('Edit'))
		const form = await dialog()
		expect(form.getByRole('button', { name: 'Save' }).disabled).toBe(true)
		await user.click(form.getByRole('button', { name: 'food' }))
		await user.type(form.getByLabelText('New topic'), 'milk{Enter}')
		await user.click(form.getByRole('button', { name: 'Save' }))
		await waitFor(() => expect(readCard('cheese')).toEqual({ ...before, topics: ['milk'] }))
	})
})

it('a card with another spelling of a topic is not changed just by opening it', async () => {
	seedAccount({ cards: { apple: { topics: ['food'] }, bread: { topics: ['Food'] } } })
	const { user } = await openApp({ page: 'Library' })
	await user.type(await screen.findByRole('searchbox'), 'bread')
	await waitFor(() => expect(shownWords()).toEqual(['bread']))
	await click(user, 'Card actions')
	await user.click(await screen.findByText('Edit'))
	expect((await dialog()).getByRole('button', { name: 'Save' }).disabled).toBe(true)
})

describe('topics in the list of cards', () => {
	let user
	const filterBy = async (name) => {
		await click(user, /^Filter by topic/)
		await screen.findByText('Edit topics')
		await user.click(within(document.querySelector('.library__topics')).getByText(name))
	}
	const pick = (word) => user.click(screen.getByText(word, { selector: '.card-item__word' }))

	beforeEach(async () => {
		seedAccount({ cards })
		;({ user } = await openApp({ page: 'Library' }))
		await screen.findByText('5 cards')
	})

	it('filter it, a card added there gets the topic', async () => {
		await filterBy('food')
		await waitFor(() => expect(shownWords()).toEqual(['apple', 'bread', 'cheese']))
		await click(user, 'Add card')
		expect((await dialog()).getByRole('button', { name: 'food' }).getAttribute('aria-pressed')).toBe('true')
		await user.click((await dialog()).getByRole('button', { name: 'Close' }))
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

		await filterBy('No topic')
		await waitFor(() => expect(shownWords()).toEqual(['dog']))
	})

	it('are set for cards gathered from several searches, the rest does not change', async () => {
		const before = Object.fromEntries(listCards().map((card) => [card.id, card]))
		await click(user, 'Select cards')
		await pick('dog')
		await user.type(screen.getByRole('searchbox'), 'bread')
		await waitFor(() => expect(shownWords()).toEqual(['bread']))
		await pick('bread')
		await screen.findByText('2 selected')
		await click(user, 'Set topics')

		const form = await dialog()
		expect(form.getByRole('button', { name: 'food' }).getAttribute('aria-pressed')).toBe('mixed')
		await user.type(form.getByLabelText('New topic'), 'pets')
		await user.click(form.getByRole('button', { name: 'Save' }))
		await screen.findByText('Topics saved')

		expect(listCards()).toEqual(
			Object.values({ ...before, dog: { ...before.dog, topics: ['pets'] }, bread: { ...before.bread, topics: ['food', 'home', 'pets'] } })
		)
		await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull())
	})

	it('the menu counts only the cards that match the search and the level', async () => {
		await user.type(screen.getByRole('searchbox'), 'bread')
		await waitFor(() => expect(shownWords()).toEqual(['bread']))
		await click(user, /^Filter by topic/)
		await screen.findByText('Edit topics')
		const counts = [...document.querySelectorAll('.library__topics .q-item')].map((item) => item.textContent)
		expect(counts.slice(0, -1)).toEqual(['All topics1', 'No topic0', 'food1', 'home1', 'work0'])
	})

	it('a wrong tap on a topic of only some cards can be taken back', async () => {
		await click(user, 'Select cards')
		await pick('apple')
		await pick('dog')
		await click(user, 'Set topics')
		const form = await dialog()
		const food = form.getByRole('button', { name: 'food' })
		const save = form.getByRole('button', { name: 'Save' })
		expect(save.disabled).toBe(true)
		for (const state of ['true', 'false', 'mixed']) {
			await user.click(food)
			expect(food.getAttribute('aria-pressed')).toBe(state)
			expect(save.disabled).toBe(state === 'mixed')
		}
	})

	it('a long press starts the selection', async () => {
		const card = screen.getByText('dog', { selector: '.card-item__word' }).closest('.card-item')
		fireEvent.mouseDown(card, { button: 0 })
		await screen.findByText('1 selected')
		fireEvent.mouseUp(card)
		fireEvent.click(card) // some browsers send it after a long press
		await new Promise((resolve) => setTimeout(resolve, 200))
		expect(screen.getByText('1 selected')).toBeTruthy()

		await user.click(card)
		await screen.findByText('0 selected')
	})

	it('can be renamed, the choice for learning follows', async () => {
		await openTab(user, 'Learn')
		await chooseTopic(user, 'home')
		await openTab(user, 'Cards')
		await click(user, /^Filter by topic/)
		await user.click(await screen.findByText('Edit topics'))
		await click(user, 'Rename home')
		const input = await screen.findByLabelText('Topic name')
		await user.clear(input)
		await user.type(input, 'House')
		await click(user, 'Rename')
		await screen.findByText('Topic renamed')
		expect(readCard('bread').topics).toEqual(['food', 'House'])
		expect(readCard('apple').topics).toEqual(['food'])

		await openApp()
		await button(/^Topic\s*House/)
	})

	it('are removed without the cards', async () => {
		await click(user, /^Filter by topic/)
		await user.click(await screen.findByText('Edit topics'))
		await click(user, 'Remove food')
		await screen.findByText(/The cards stay/)
		await user.click(screen.getByRole('button', { name: 'Remove' }))
		await screen.findByText('Topic removed')
		expect(listCards()).toHaveLength(5)
		expect(listCards().map(({ topics }) => topics)).toEqual([[], ['home'], [], ['work'], undefined])
	})
})

it('every profile has its own topics', async () => {
	seedAccount({
		cards: { ...cards, casa: { profileId: 'it1', topics: ['dom'] } },
		profiles: { default: makeProfile(), it1: makeProfile({ name: 'Italian', lang: 'it', createdAt: '2026-01-01' }) }
	})
	const { user } = await openApp()
	await chooseTopic(user, 'work')
	await click(user, 'Switch profile')
	await user.click(await screen.findByText('Italian'))
	await button(/^Topic\s*All topics/)
	await click(user, /^Topic/)
	const sheet = await dialog()
	expect(sheet.getByText('dom')).toBeTruthy()
	expect(sheet.queryByText('food')).toBeNull()
})

it('more cards than fit into one batch get a topic', async () => {
	seedAccount({ cards: Object.fromEntries(Array.from({ length: 501 }, (_, index) => [`w${index}`, {}])) })
	const { user } = await openApp({ page: 'Library' })
	await click(user, 'Select cards')
	await click(user, 'Select all')
	await screen.findByText('501 selected')
	await click(user, 'Set topics')
	await user.type((await dialog()).getByLabelText('New topic'), 'big')
	await confirmIn(user, 'Save')
	await screen.findByText('Topics saved')
	expect(fakeDb.list(cardsPath).every(({ topics }) => topics?.[0] === 'big')).toBe(true)
})
