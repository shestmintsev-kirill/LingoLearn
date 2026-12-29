import { describe, expect, it } from '@jest/globals'
import { calculateIntervals, formatTimeLeft, getLevelState, getTimeUntilDue, rulesByLevel } from '@/helpers/cardIntervals'

describe('calculateIntervals', () => {
	it('uses zero-day interval for level 1', () => {
		const now = new Date('2026-01-10T12:00:00.000Z')
		const result = calculateIntervals(
			{ level: 1, date: '2026-01-09T12:00:00.000Z' },
			now
		)
		expect(result.lvl).toBe(1)
		expect(result.intervalForLevel.interval).toBe(0)
		expect(result.realInterval.days).toBe(1)
	})

	it('falls back to formula for levels above rules table', () => {
		const now = new Date('2026-01-20T00:00:00.000Z')
		const result = calculateIntervals(
			{ level: 12, date: '2026-01-01T00:00:00.000Z' },
			now
		)
		expect(result.intervalForLevel.interval).toBe(40)
	})

	it('never shortens the interval as the level grows', () => {
		const getInterval = (level) => calculateIntervals({ level, date: '2026-01-01' }).intervalForLevel.interval
		const intervals = Array.from({ length: rulesByLevel.length + 5 }, (_, i) => getInterval(i + 1))
		expect(intervals).toEqual([...new Set(intervals)].sort((a, b) => a - b))
	})

	it('brings a forgotten card back in a day at any level', () => {
		const getInterval = (level) => calculateIntervals({ level, date: '2026-01-01', relearn: true }).intervalForLevel.interval
		expect([1, 2, 10, 15].map(getInterval)).toEqual([0, 1, 1, 1])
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
