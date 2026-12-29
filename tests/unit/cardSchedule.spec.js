import { describe, expect, it } from 'vitest'
import {
	formatTimeLeft,
	getCardState,
	getForgottenProgress,
	getInterval,
	getLearnedProgress,
	getLevelState,
	getNewProgress,
	getTimeUntilDue,
	isHardCard,
	orderForStudy,
	pickProgress
} from '@/helpers/cardSchedule'

// Local time on purpose: a study day depends on it
const at = (day, hour = 21, minute = 0) => new Date(2026, 0, day, hour, minute)
const newCard = { level: 1, date: at(1).toISOString() }

const answerOnTime = (card, times) => {
	const intervals = []
	let current = card
	for (let i = 0; i < times; i++) {
		const now = new Date(current.date)
		now.setDate(now.getDate() + getInterval(current))
		current = { ...current, ...getLearnedProgress(current, { now }) }
		intervals.push(getInterval(current))
	}
	return { card: current, intervals }
}

describe('intervals', () => {
	it('grow after every correct answer, up to a year', () => {
		const { card, intervals } = answerOnTime(newCard, 6)
		expect(intervals).toEqual([2, 11, 46, 163, 365, 365])
		expect(card.level).toBe(7)
	})

	it('stay the same for cards learned before FSRS until they are answered', () => {
		const oldIntervals = [1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40, 60]
		expect(oldIntervals.map((_, i) => getInterval({ level: i + 2 }))).toEqual(oldIntervals)
	})

	it('grow moderately at the first answer of an old card', () => {
		const [next] = answerOnTime({ level: 10, date: at(1).toISOString() }, 1).intervals
		expect(next).toBeGreaterThan(40)
		expect(next).toBeLessThan(90)
	})

	it('grow more if the card is remembered after a longer break', () => {
		const card = { level: 10, date: at(1).toISOString() }
		const onTime = getLearnedProgress(card, { now: at(26) })
		const late = getLearnedProgress(card, { now: at(56) })
		expect(getInterval(late)).toBeGreaterThan(getInterval(onTime))
	})
})

describe('a mistake', () => {
	const card = { level: 10, date: at(1).toISOString() }
	const forgotten = { ...card, ...getForgottenProgress(card, at(26)) }

	it('lowers the level and keeps the card due until it is learned again', () => {
		expect(forgotten.level).toBe(9)
		expect(getTimeUntilDue(forgotten, at(26))).toBe(0)
		expect(getForgottenProgress(newCard, at(1)).level).toBe(1)
	})

	it('shortens the interval to several days, and it grows gradually again', () => {
		const learned = { ...forgotten, ...getLearnedProgress(forgotten, { isForgotten: true, now: at(26) }) }
		expect(learned).toMatchObject({ level: 10, isLapsed: false, stability: forgotten.stability })
		expect(getInterval(learned)).toBeLessThanOrEqual(3)
		const [next] = answerOnTime(learned, 1).intervals
		expect(next).toBeLessThan(10)
	})

	it('can be undone completely', () => {
		expect({ ...forgotten, ...pickProgress(card) }).toEqual({ ...card, stability: null, difficulty: null, isLapsed: false })
		expect(getInterval({ ...forgotten, ...pickProgress(card) })).toBe(25)
	})
})

describe('time until due', () => {
	it('ends when the day starts, not at the hour of the last review', () => {
		const card = { level: 2, date: at(1, 21).toISOString() }
		expect(getTimeUntilDue(card, at(2, 3, 59))).toBe(60 * 1000)
		expect(getTimeUntilDue(card, at(2, 4))).toBe(0)
	})

	it('counts a review after midnight as the previous evening', () => {
		expect(getTimeUntilDue({ level: 2, date: at(2, 1).toISOString() }, at(2, 8))).toBe(0)
	})

	it('is zero for new, reset and broken cards', () => {
		expect(getTimeUntilDue(newCard, at(1))).toBe(0)
		expect(getTimeUntilDue({ level: 7, stability: 90, difficulty: 3, ...getNewProgress(at(1)) }, at(1))).toBe(0)
		expect(getTimeUntilDue({ level: 7 }, at(1))).toBe(0)
	})

	it('is formatted in days, hours and minutes, never as zero', () => {
		expect([50, 5.5, 0.2, 0.0001].map((hours) => formatTimeLeft(hours * 3600 * 1000))).toEqual(['2 d', '5 h', '12 min', '1 min'])
	})
})

describe('orderForStudy', () => {
	const review = (id, daysAgo, stability) => ({ id, level: 5, stability, difficulty: 5, date: at(31 - daysAgo).toISOString() })

	it('puts forgotten and then the most overdue cards first', () => {
		const cards = [review('fresh', 10, 10), review('overdue', 20, 5), { ...review('lapsed', 0, 2), isLapsed: true }]
		expect(orderForStudy(cards, at(31)).map(({ id }) => id)).toEqual(['lapsed', 'overdue', 'fresh'])
	})

	it('gives new cards every fourth place', () => {
		const reviews = Array.from({ length: 5 }, (_, i) => review(`r${i}`, 10, 5))
		const newCards = [{ ...newCard, id: 'n0' }, { ...newCard, id: 'n1' }, { ...newCard, id: 'n2' }]
		expect(orderForStudy([...newCards, ...reviews], at(31)).map(({ id }) => id)).toEqual(['r0', 'r1', 'r2', 'n0', 'r3', 'r4', 'n1', 'n2'])
	})
})

it('getCardState shows a due card as learn and the rest by the level', () => {
	const card = { level: 6, date: at(1).toISOString() }
	expect([getCardState(card, at(7)), getCardState(card, at(8))]).toEqual(['learned', 'learn'])
	expect([1, 2, 5, 6, 12].map(getLevelState)).toEqual(['learn', 'known', 'known', 'learned', 'learned'])
})

describe('hard cards', () => {
	const forget = (card, day) => ({ ...card, ...getForgottenProgress(card, at(day)) })
	const learn = (card, day, options) => ({ ...card, ...getLearnedProgress(card, { now: at(day), ...options }) })

	it('are the ones forgotten after they were known', () => {
		const known = learn(newCard, 1)
		expect(isHardCard(known)).toBe(false)
		expect(isHardCard(forget(known, 5))).toBe(true)
		expect(isHardCard(forget({ level: 6, date: at(1).toISOString() }, 9))).toBe(true) // learned before FSRS
	})

	it('a new word is not hard because it was not known yet', () => {
		expect(isHardCard(newCard)).toBe(false)
		expect(isHardCard(learn(forget(newCard, 1), 1, { isForgotten: true }))).toBe(false)
	})

	it('are not hard any more when remembered for weeks', () => {
		let card = learn(forget(learn(newCard, 1), 5), 5, { isForgotten: true })
		for (let i = 0; i < 12 && isHardCard(card); i++) {
			const now = new Date(card.date)
			now.setDate(now.getDate() + getInterval(card))
			card = { ...card, ...getLearnedProgress(card, { now }) }
		}
		expect(isHardCard(card)).toBe(false)
		expect(getInterval(card)).toBeGreaterThanOrEqual(21)
	})
})
