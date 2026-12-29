import { describe, expect, it } from '@jest/globals'
import { formatTimeLeft, getCardState, getInterval, getLevelState, getTimeUntilDue, rulesByLevel } from '@/helpers/cardIntervals'

describe('getInterval', () => {
	it('is zero for level 1 and follows the formula above the table', () => {
		expect(getInterval({ level: 1 })).toBe(0)
		expect(getInterval({ level: 12 })).toBe(40)
	})

	it('never gets shorter as the level grows', () => {
		const intervals = Array.from({ length: rulesByLevel.length + 5 }, (_, i) => getInterval({ level: i + 1 }))
		expect(intervals).toEqual([...new Set(intervals)].sort((a, b) => a - b))
	})

	it('brings a forgotten card back in a day at any level', () => {
		expect([1, 2, 10, 15].map((level) => getInterval({ level, relearn: true }))).toEqual([0, 1, 1, 1])
	})
})

describe('getCardState', () => {
	const date = '2026-01-01T12:00:00.000Z'

	it('changes to learn exactly when the interval is over', () => {
		expect(getCardState({ level: 6, date }, new Date('2026-01-08T11:59:59.000Z'))).toBe('learned')
		expect(getCardState({ level: 6, date }, new Date('2026-01-08T12:00:00.000Z'))).toBe('learn')
		expect(getCardState({ level: 3, date }, new Date('2026-01-02T12:00:00.000Z'))).toBe('known')
	})

	it('does not lose a card without a date', () => {
		expect(getCardState({ level: 7 }, new Date())).toBe('learn')
	})
})

describe('time until due', () => {
	const now = new Date('2026-01-10T12:00:00.000Z')

	it('is zero for level 1 and for overdue cards', () => {
		expect(getTimeUntilDue({ level: 1, date: '2026-01-10T11:00:00.000Z' }, now)).toBe(0)
		expect(getTimeUntilDue({ level: 2, date: '2026-01-08T12:00:00.000Z' }, now)).toBe(0)
	})

	it('counts from the last review by the interval of the level', () => {
		const timeLeft = getTimeUntilDue({ level: 3, date: '2026-01-10T06:00:00.000Z' }, now)
		expect(formatTimeLeft(timeLeft)).toBe('1 d')
	})

	it('formats hours and minutes, never showing zero minutes', () => {
		expect(formatTimeLeft(5.5 * 60 * 60 * 1000)).toBe('5 h')
		expect(formatTimeLeft(12 * 60 * 1000)).toBe('12 min')
		expect(formatTimeLeft(1000)).toBe('1 min')
	})
})

describe('getLevelState', () => {
	it('splits levels the same way as the counters', () => {
		expect([1, 2, 5, 6, 12].map(getLevelState)).toEqual(['learn', 'known', 'known', 'learned', 'learned'])
	})
})

it('treats a card without a date as due instead of returning NaN', () => {
	expect(getTimeUntilDue({ level: 3 }, new Date())).toBe(0)
})
