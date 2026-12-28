import { describe, expect, it } from '@jest/globals'
import {
	buildSessionSizeOptions,
	filterCardsBySession,
	getSessionProgress,
	getStudySessionSizePreference,
	hasUnfinishedSession,
	pickSessionCardIds,
	plannedSessionCount,
	resolveSessionSizeSelection,
	setStudySessionSizePreference
} from '@/helpers/studySession'

const identityShuffle = (array) => array

describe('pickSessionCardIds', () => {
	const cards = Array.from({ length: 120 }, (_, i) => ({ id: `id-${i}` }))

	it('picks exactly N when pool is larger than limit', () => {
		const ids = pickSessionCardIds(cards, 20, identityShuffle)
		expect(ids).toHaveLength(20)
		expect(ids.every((id) => id.startsWith('id-'))).toBe(true)
	})

	it('picks all when due count is below limit', () => {
		const small = cards.slice(0, 15)
		const ids = pickSessionCardIds(small, 50, identityShuffle)
		expect(ids).toHaveLength(15)
	})

	it('picks all ids when limit is null', () => {
		const ids = pickSessionCardIds(cards.slice(0, 5), null, identityShuffle)
		expect(ids).toEqual(['id-0', 'id-1', 'id-2', 'id-3', 'id-4'])
	})
})

describe('filterCardsBySession', () => {
	it('keeps only session cards', () => {
		const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
		expect(filterCardsBySession(cards, ['a', 'c'])).toEqual([{ id: 'a' }, { id: 'c' }])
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

describe('plannedSessionCount', () => {
	it('caps by due count', () => {
		expect(plannedSessionCount(47, 20)).toBe(20)
		expect(plannedSessionCount(15, 50)).toBe(15)
		expect(plannedSessionCount(100, null)).toBe(100)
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
