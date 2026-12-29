import { screen, waitFor } from '@testing-library/dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { button, cardsPath, click, confirmIn, daysAgo, dialog, listCards, openApp, readCard, seedAccount } from '../support/app'
import { fakeDb } from '../support/fakeFirestore'

const shownWords = () => [...document.querySelectorAll('.card-item__word')].map((element) => element.textContent)
const cards = {
	dog: { translate: 'собака', level: 1 },
	house: { translate: 'дом', level: 3, date: daysAgo(0), stability: 20, difficulty: 5 },
	tree: { translate: 'дерево', level: 8, date: daysAgo(0), stability: 200, difficulty: 5 },
	bread: { translate: 'хлеб', level: 6, date: daysAgo(300), stability: 20, difficulty: 5 }
}

describe('cards list', () => {
	let user
	const openMenu = async (word, action) => {
		const card = [...document.querySelectorAll('.card-item')].find((element) => element.textContent.includes(word))
		await user.click(card.querySelector('[aria-label="Card actions"]'))
		await user.click(await screen.findByText(action))
	}
	beforeEach(async () => {
		seedAccount({ cards })
		;({ user } = await openApp({ page: 'Library' }))
		await screen.findByText('4 cards')
	})

	it('filters by state: a card that is due is always to learn', async () => {
		await click(user, 'To learn')
		await waitFor(() => expect(shownWords()).toEqual(['dog', 'bread']))
		await click(user, 'Known')
		await waitFor(() => expect(shownWords()).toEqual(['house']))
		await click(user, 'Learned')
		await waitFor(() => expect(shownWords()).toEqual(['tree']))
	})

	it('finds a card by its word or translation', async () => {
		const search = screen.getByRole('searchbox')
		await user.type(search, 'HOU')
		await waitFor(() => expect(shownWords()).toEqual(['house']))
		await user.clear(search)
		await user.type(search, ' дере')
		await waitFor(() => expect(shownWords()).toEqual(['tree']))

		await user.type(search, 'zzz')
		await click(user, 'Clear filters')
		await waitFor(() => expect(shownWords()).toHaveLength(4))
	})

	it('sorts by level', async () => {
		await click(user, 'Sort')
		await user.click(await screen.findByText('Highest level first'))
		await waitFor(() => expect(shownWords()).toEqual(['tree', 'bread', 'house', 'dog']))
	})

	it('adds a new card without extra spaces', async () => {
		await click(user, 'Add card')
		const form = await dialog()
		await user.type(form.getByLabelText('Word *'), ' odd/weird ')
		await user.type(form.getByLabelText('Translation *'), ' странный ')
		await user.click(form.getByRole('button', { name: 'Save' }))

		await screen.findByText('5 cards')
		expect(listCards().at(-1)).toMatchObject({ word: 'odd/weird', translate: 'странный', example: '', level: 1, profileId: 'default' })
	})

	it('does not add a word twice', async () => {
		await click(user, 'Add card')
		const form = await dialog()
		await user.type(form.getByLabelText('Word *'), 'Dog ')
		await user.type(form.getByLabelText('Translation *'), 'пёс')
		await user.click(form.getByRole('button', { name: 'Save' }))

		await screen.findByText('Word already exists')
		expect(listCards()).toHaveLength(4)
	})

	it('edits a card and keeps its progress', async () => {
		await openMenu('house', 'Edit')
		const form = await dialog()
		const translation = form.getByLabelText('Translation *')
		await user.clear(translation)
		await user.type(translation, 'здание')
		await user.click(form.getByRole('button', { name: 'Save' }))

		await screen.findByText('здание')
		expect(readCard('house')).toMatchObject({ word: 'house', translate: 'здание', level: 3, stability: 20 })
	})

	it('resets the progress', async () => {
		await openMenu('tree', 'Reset progress')
		await confirmIn(user, 'Reset')
		await waitFor(() => expect(readCard('tree')).toMatchObject({ level: 1, stability: null, difficulty: null }))
	})

	it('tells when the server refuses to reset the progress', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		fakeDb.deny(`${cardsPath}/tree`)
		await openMenu('tree', 'Reset progress')
		await confirmIn(user, 'Reset')
		await screen.findByText('Something went wrong')
		expect(readCard('tree').level).toBe(8)
	})

	it('deletes a card only after a confirmation', async () => {
		await openMenu('dog', 'Delete')
		await confirmIn(user, 'Cancel')
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
		expect(readCard('dog')).toBeDefined()

		await openMenu('dog', 'Delete')
		await confirmIn(user, 'Delete')
		await screen.findByText('3 cards')
		expect(readCard('dog')).toBeUndefined()
	})
})

it('an empty profile offers to add the first card', async () => {
	seedAccount()
	await openApp({ page: 'Library' })
	await screen.findByText('No cards in this profile yet.')
	expect(await screen.findAllByRole('button', { name: 'Add card' })).toHaveLength(2)
	expect(await button('Import cards')).toBeTruthy()
})
