import { getDayKey, getDayStart } from '@/helpers/cardSchedule'

const WEEK = 7

export const getStatsYear = (dayKey) => dayKey.slice(0, 4)

/**
 * Documents of the years, { days: { '2026-12-29': { [profileId]: { done, mistakes } } } },
 * as a Map of days with all profiles together: the streak belongs to the person
 */
export const sumDays = (years) => {
	const days = new Map()
	years.forEach((year) =>
		Object.entries(year.days ?? {}).forEach(([key, profiles]) => {
			const counts = Object.values(profiles)
			const sum = (field) => counts.reduce((total, count) => total + (count[field] || 0), 0)
			days.set(key, { done: sum('done'), mistakes: sum('mistakes') })
		})
	)
	return days
}

const getDaysAgo = (now, count) => {
	const day = getDayStart(now)
	day.setDate(day.getDate() - count)
	return day
}

/** Days in a row with at least one learned card. Today may still be empty: the streak is lost only when the day is over */
export const getStreak = (days, now = new Date()) => {
	const isActive = (daysAgo) => days.get(getDayKey(getDaysAgo(now, daysAgo)))?.done > 0
	const isTodayDone = isActive(0)
	const first = isTodayDone ? 0 : 1
	let length = 0
	while (isActive(first + length)) length++
	return { length, isTodayDone }
}

/** The last seven days, today is the last one */
export const getWeek = (days, now = new Date()) =>
	Array.from({ length: WEEK }, (_, index) => {
		const date = getDaysAgo(now, WEEK - 1 - index)
		const key = getDayKey(date)
		return { key, date, done: 0, mistakes: 0, ...days.get(key) }
	})
