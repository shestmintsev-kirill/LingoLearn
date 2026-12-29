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

/** Days between reviews */
export const getInterval = ({ level, relearn }) => {
	const interval = rulesByLevel.find((rule) => rule.level === +level)?.interval ?? (level - 10) * 20
	return relearn ? Math.min(interval, RELEARN_INTERVAL) : interval
}

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Milliseconds until the card is due again, 0 if it is due already */
export const getTimeUntilDue = (card, now = new Date()) => {
	if (+card.level === levelLines.toLearn) return 0
	const timeLeft = new Date(card.date).getTime() + (getInterval(card) * DAY) - now.getTime()
	return Math.max(0, timeLeft || 0) // a card without a date gives NaN
}

export const formatTimeLeft = (ms) => {
	if (ms >= DAY) return `${Math.floor(ms / DAY)} d`
	if (ms >= HOUR) return `${Math.floor(ms / HOUR)} h`
	return `${Math.max(1, Math.floor(ms / MINUTE))} min`
}

/** 'learn' | 'known' | 'learned' by the level alone */
export const getLevelState = (level) => {
	if (+level <= levelLines.toLearn) return 'learn'
	return +level <= levelLines.known ? 'known' : 'learned'
}

/** The same three states for the counters and lists: a card that is due is always 'learn' */
export const getCardState = (card, now) => (getTimeUntilDue(card, now) ? getLevelState(card.level) : 'learn')
