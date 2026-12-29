import { describe, expect, it } from 'vitest'
import { parseBulkWordsJson } from '@/helpers/bulkImport'
import { buildCardsExport, getExportFileName } from '@/helpers/cardExport'

const profiles = [
	{ id: 'default', name: 'English', lang: 'en' },
	{ id: 'p1', name: 'Italiano', lang: 'it' },
	{ id: 'p2', name: 'Travel', lang: 'it' }
]
const cards = [
	{ id: 'a', word: 'dog', translate: 'собака', level: 3, date: '2026-01-01T00:00:00.000Z' }, // saved before profiles
	{ id: 'b', word: 'casa', translate: 'дом "home"', example: 'La casa\nè qui.', level: 5, stability: 46.1, difficulty: 2.1, isLapsed: false, profileId: 'p1' },
	{ id: 'c', word: 'treno', translate: '🚆', level: 1, profileId: 'p2' },
	{ id: 'd', word: 'lost', translate: 'потерян', level: 1, profileId: 'removed' }
]
const exported = buildCardsExport(cards, profiles)

describe('buildCardsExport', () => {
	it('keeps every card with its progress, but without ids', () => {
		expect(exported.profiles.map(({ name, words }) => [name, words.map(({ word }) => word)])).toEqual([
			['English', ['dog', 'lost']],
			['Italiano', ['casa']],
			['Travel', ['treno']]
		])
		expect(exported.profiles[1].words[0]).toEqual({
			word: 'casa',
			translate: 'дом "home"',
			example: 'La casa\nè qui.',
			level: 5,
			stability: 46.1,
			difficulty: 2.1,
			isLapsed: false
		})
	})

	it('can be imported back into the same profile', () => {
		const importTo = (profile) => parseBulkWordsJson(JSON.stringify(exported), [], profile)
		expect(importTo(profiles[1]).items).toMatchObject([{ word: 'casa', translate: 'дом "home"', example: 'La casa\nè qui.', selected: true }])
		expect(importTo(profiles[2]).items).toMatchObject([{ word: 'treno' }])
		expect(importTo({ name: 'Another', lang: 'it' }).items).toMatchObject([{ word: 'casa' }])
		expect(importTo({ name: 'Français', lang: 'fr' })).toEqual({ items: [], error: 'No cards for this profile in the JSON' })
	})
})

it('getExportFileName uses the local date', () => {
	expect(getExportFileName(new Date(2026, 0, 5, 23, 59))).toBe('LingoLearn-2026-01-05.json')
})
