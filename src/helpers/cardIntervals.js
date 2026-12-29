import helpers from '@/helpers'

export const rulesByLevel = [
	{ level: 1, interval: 0 },
	{ level: 2, interval: 1 },
	{ level: 3, interval: 2 },
	{ level: 4, interval: 3 },
	{ level: 5, interval: 5 },
	{ level: 6, interval: 7 },
	{ level: 7, interval: 10 },
	{ level: 8, interval: 15 },
	{ level: 9, interval: 20 },
	{ level: 10, interval: 25 },
	{ level: 11, interval: 30 }
]

/** A card forgotten in its last session comes back this soon, whatever its level is */
const RELEARN_INTERVAL = 1

export const levelLines = {
	toLearn: 1,
	known: 5,
	learned: 10
}

export const calculateIntervals = (card, now = new Date()) => {
	const lvl = +card.level
	const realInterval = helpers.getDateTimeBetween(card.date, now)
	const { interval } = rulesByLevel.find((rule) => rule.level === lvl) ?? { interval: (lvl - 10) * 20 }
	const intervalForLevel = { interval: card.relearn ? Math.min(interval, RELEARN_INTERVAL) : interval }
	return { lvl, realInterval, intervalForLevel }
}

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Milliseconds until the card is due again, 0 if it is due already */
export const getTimeUntilDue = (card, now = new Date()) => {
	const { lvl, intervalForLevel } = calculateIntervals(card, now)
	if (lvl === levelLines.toLearn) return 0
	const timeLeft = new Date(card.date).getTime() + (intervalForLevel.interval * DAY) - now.getTime()
	return Math.max(0, timeLeft || 0) // a card without a date gives NaN
}

export const formatTimeLeft = (ms) => {
	if (ms >= DAY) return `${Math.floor(ms / DAY)} d`
	if (ms >= HOUR) return `${Math.floor(ms / HOUR)} h`
	return `${Math.max(1, Math.floor(ms / MINUTE))} min`
}

export const getLevelState = (level) => {
	if (+level <= levelLines.toLearn) return 'learn'
	return +level <= levelLines.known ? 'known' : 'learned'
}
