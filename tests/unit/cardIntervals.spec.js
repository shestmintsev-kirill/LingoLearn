import { describe, expect, it } from '@jest/globals'
import { calculateIntervals } from '@/helpers/cardIntervals'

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
})