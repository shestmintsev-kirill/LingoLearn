import { describe, expect, it } from 'vitest'
import { getStreak, getWeek, sumDays } from '@/helpers/activity'

const makeDays = (...keys) => sumDays([{ days: Object.fromEntries(keys.map((key) => [key, { default: { done: 1 } }])) }])
const noon = (year, month, day) => new Date(year, month - 1, day, 12)

describe('streak', () => {
	it('counts days in a row, over the new year and the change of clocks too', () => {
		expect(getStreak(makeDays('2025-12-30', '2025-12-31', '2026-01-01'), noon(2026, 1, 1))).toEqual({ length: 3, isTodayDone: true })
		expect(getStreak(makeDays('2026-03-28', '2026-03-29', '2026-03-30'), noon(2026, 3, 30)).length).toBe(3)
	})

	it('is kept until the end of today and lost after a missed day', () => {
		const days = makeDays('2026-05-01', '2026-05-02')
		expect(getStreak(days, noon(2026, 5, 3))).toEqual({ length: 2, isTodayDone: false })
		expect(getStreak(days, noon(2026, 5, 4)).length).toBe(0)
	})

	it('a late evening still belongs to its day', () => {
		expect(getStreak(makeDays('2026-05-02'), new Date(2026, 4, 3, 2)).isTodayDone).toBe(true)
	})

	it('does not count a day whose only answer was undone', () => {
		expect(getStreak(sumDays([{ days: { '2026-05-02': { default: { done: 0 } } } }]), noon(2026, 5, 2)).length).toBe(0)
	})
})

it('a week adds the profiles together and shows empty days', () => {
	const days = sumDays([{ days: { '2026-05-02': { default: { done: 3, mistakes: 1 }, italian: { done: 2 } } } }, {}])
	const week = getWeek(days, noon(2026, 5, 3))
	expect(week.map(({ done }) => done)).toEqual([0, 0, 0, 0, 0, 5, 0])
	expect(week[5]).toMatchObject({ key: '2026-05-02', mistakes: 1 })
})
