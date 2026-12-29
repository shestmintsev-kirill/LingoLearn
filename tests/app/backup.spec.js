import { screen, waitFor } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { cardsPath, click, dialog, listCards, makeProfile, openApp, seedAccount } from '../support/app'
import { fakeDb } from '../support/fakeFirestore'

const withoutIds = (cards) => cards.map(({ id, ...card }) => card).sort((a, b) => a.word.localeCompare(b.word)) // eslint-disable-line no-unused-vars

const openImport = async (user) => {
	await click(user, 'Import cards')
	return dialog()
}
const chooseFile = (user, file) => user.upload(document.querySelector('input[type=file]'), file)

const exportFile = async () => {
	let file = null
	vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (blob) => ((file = blob), 'blob:x'), revokeObjectURL: () => {} }))
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
	const { user } = await openApp({ page: 'Settings' })
	await user.click(await screen.findByText('Export cards'))
	await screen.findByText(/^Exported/)
	return file
}

describe('backup', () => {
	it('brings lost cards back with their progress and leaves the others alone', async () => {
		seedAccount({
			cards: {
				casa: { level: 6, date: '2026-01-05T10:00:00.000Z', stability: 33.3, difficulty: 4.2, isLapsed: false, example: 'La "casa"\nè qui 🏠', topics: ['dom', 'work'] },
				treno: { level: 2, date: '2026-01-06T10:00:00.000Z', stability: 2, difficulty: 7, isLapsed: true },
				pane: { level: 3 }
			},
			profiles: { default: makeProfile({ name: 'Italian', lang: 'it' }) }
		})
		const before = withoutIds(listCards())
		const file = await exportFile()
		expect(file.name).toMatch(/^LingoLearn-\d{4}-\d\d-\d\d\.json$/)

		fakeDb.remove(`${cardsPath}/casa`)
		fakeDb.remove(`${cardsPath}/treno`)
		const { user } = await openApp({ page: 'Library' })
		const form = await openImport(user)
		await chooseFile(user, file)
		await form.findByText('2 new, 1 already exist')
		await user.click(form.getByRole('button', { name: 'Import 2 cards' }))

		await screen.findByText('3 cards')
		expect(withoutIds(listCards())).toEqual(before)
	})

	it('explains what is wrong with a file', async () => {
		seedAccount()
		const { user } = await openApp({ page: 'Library' })
		const form = await openImport(user)
		await chooseFile(user, new File(['{oops'], 'cards.json', { type: 'application/json' }))
		await form.findByText('Invalid JSON format')
		expect(form.getByRole('button', { name: 'Import' }).disabled).toBe(true)
	})
})

it('imports more cards than fit into one Firestore batch', async () => {
	seedAccount()
	const { user } = await openApp({ page: 'Library' })
	const form = await openImport(user)
	const words = Array.from({ length: 501 }, (_, index) => ({ word: `word ${index}`, translate: `слово ${index}` }))
	await user.click(form.getByLabelText('JSON'))
	await user.paste(JSON.stringify(words))
	await user.click(await form.findByRole('button', { name: 'Import 501 cards' }))

	await waitFor(() => expect(listCards()).toHaveLength(501))
	expect(listCards()[500]).toMatchObject({ word: 'word 500', level: 1, profileId: 'default' })
})
