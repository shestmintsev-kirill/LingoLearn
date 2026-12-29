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
		expect(importTo({ name: 'Français', lang: 'fr' })).toEqual({ items: [], error: 'No cards for this profile' })
	})
})

describe('progress in an exported file', () => {
	const importWords = (words) => parseBulkWordsJson(JSON.stringify({ profiles: [{ name: 'English', lang: 'en', words }] }), [], profiles[0]).items
	const base = { word: 'dog', translate: 'собака' }
	const date = '2026-01-01T00:00:00.000Z'

	it('comes back the same', () => {
		const progress = { level: 5, date, stability: 46.1, difficulty: 2.1, isLapsed: true }
		expect(importWords([{ ...base, ...progress }])[0].progress).toEqual(progress)
		expect(importWords([{ ...base, level: 3, date }])[0].progress).toEqual({ level: 3, date, stability: null, difficulty: null, isLapsed: false })
	})

	it('is ignored when broken', () => {
		const getProgress = (fields) => importWords([{ ...base, ...fields }])[0].progress
		expect([getProgress({}), getProgress({ level: '3' }), getProgress({ level: 0 }), getProgress({ level: 1.5 })]).toEqual([null, null, null, null])
		expect(getProgress({ level: 3, date: 'soon', stability: -1, difficulty: 50 })).toEqual({ level: 3, date: null, stability: null, difficulty: null, isLapsed: false })
		expect(importWords([null])[0]).toMatchObject({ isValid: false, progress: null })
	})

	it('is not taken from a plain list of words', () => {
		expect(parseBulkWordsJson(JSON.stringify([{ ...base, level: 7 }])).items[0].progress).toBeNull()
	})
})

it('getExportFileName uses the local date', () => {
	expect(getExportFileName(new Date(2026, 0, 5, 23, 59))).toBe('LingoLearn-2026-01-05.json')
})
