import { describe, expect, it } from '@jest/globals'
import {
	buildSessionSizeOptions,
	filterCardsBySession,
	getSessionProgress,
	getStudySessionSizePreference,
	hasUnfinishedSession,
	pickSessionCardIds,
	resolveSessionSizeSelection,
	setStudySessionSizePreference
} from '@/helpers/studySession'

describe('pickSessionCardIds', () => {
	const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

	it('takes the first cards of the list, all of them without a limit', () => {
		expect(pickSessionCardIds(cards, 2)).toEqual(['a', 'b'])
		expect(pickSessionCardIds(cards, 50)).toEqual(['a', 'b', 'c'])
		expect(pickSessionCardIds(cards, null)).toEqual(['a', 'b', 'c'])
	})
})

describe('filterCardsBySession', () => {
	it('keeps only session cards in the session order', () => {
		const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
		expect(filterCardsBySession(cards, ['c', 'a', 'gone'])).toEqual([{ id: 'c' }, { id: 'a' }])
	})

	it('returns all cards when session list is empty', () => {
		const cards = [{ id: 'a' }]
		expect(filterCardsBySession(cards, [])).toEqual(cards)
		expect(filterCardsBySession(cards, null)).toEqual(cards)
	})
})

describe('getSessionProgress', () => {
	it('counts unique remaining ids in queue', () => {
		const progress = getSessionProgress(
			['a', 'b', 'c'],
			[{ id: 'a' }, { id: 'a' }, { id: 'b' }]
		)
		expect(progress).toMatchObject({ total: 3, done: 1, remaining: 2, label: '1/3' })
	})
})

describe('hasUnfinishedSession', () => {
	it('is true when sessionCardIds present', () => {
		expect(hasUnfinishedSession({ sessionCardIds: ['x'], refreshCardsIds: [], secondStepCardsIds: [] })).toBe(true)
	})

	it('is true for legacy queue-only storage', () => {
		expect(hasUnfinishedSession({ refreshCardsIds: [{ id: '1' }], secondStepCardsIds: [] })).toBe(true)
	})

	it('is false when storage is empty', () => {
		expect(hasUnfinishedSession(null)).toBe(false)
	})
})

describe('buildSessionSizeOptions', () => {
	it('lists values in steps of five plus All', () => {
		const options = buildSessionSizeOptions(47)
		expect(options.map((o) => o.value)).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 'all'])
	})

	it('uses due count when below step', () => {
		expect(buildSessionSizeOptions(3).map((o) => o.value)).toEqual([3, 'all'])
	})
})

describe('resolveSessionSizeSelection', () => {
	it('falls back to largest valid step not above preference', () => {
		expect(resolveSessionSizeSelection(37, 47)).toBe(35)
		expect(resolveSessionSizeSelection(null, 20)).toBe('all')
	})
})

describe('getStudySessionSizePreference', () => {
	it('falls back to the default until the user picks a size', () => {
		localStorage.clear()
		expect(getStudySessionSizePreference('u1')).toBe(20)
		setStudySessionSizePreference('u1', 35)
		expect(getStudySessionSizePreference('u1')).toBe(35)
		setStudySessionSizePreference('u1', null)
		expect(getStudySessionSizePreference('u1')).toBeNull()
	})
})
