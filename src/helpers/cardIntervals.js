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
	{ level: 10, interval: 25 }
]

export const levelLines = {
	toLearn: 1,
	known: 5,
	learned: 10
}

export const calculateIntervals = (card, now = new Date()) => {
	const lvl = +card.level
	const realInterval = helpers.getDateTimeBetween(card.date, now)
	const intervalForLevel = rulesByLevel.find((rule) => rule.level === lvl) || { interval: (lvl - 10) * 20 }
	return { lvl, realInterval, intervalForLevel }
}