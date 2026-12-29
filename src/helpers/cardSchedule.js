import { Rating } from 'ts-fsrs'
import { FSRS6Model, FSRS6_DEFAULT_WEIGHTS } from 'ts-fsrs/models/fsrs-6'

/**
 * When to show a card again, by FSRS: https://github.com/open-spaced-repetition/ts-fsrs
 * A card keeps its memory state in stability (days until the chance to recall it drops to 90%) and difficulty (1–10).
 *
 * Not FSRS-7: its memory state has to be rebuilt from the full history of answers, which is not stored.
 */
const model = FSRS6Model.create({
	config: {
		weights: [...FSRS6_DEFAULT_WEIGHTS],
		enableShortTerm: false, // only the first answer of a session counts, the rest is practice
		numRelearningSteps: 0
	}
})
const DESIRED_RETENTION = 0.9
const MAX_INTERVAL = 365

/** The day starts at night, so a late session still belongs to the evening */
const DAY_START_HOUR = 4

export const FIRST_LEVEL = 1
const MAX_KNOWN_LEVEL = 5

/** Fixed intervals used before FSRS: cards answered back then keep them until the next answer */
const OLD_INTERVALS = [0, 1, 2, 3, 5, 7, 10, 15, 20, 25, 30]
const getOldInterval = (level) => OLD_INTERVALS[level - 1] ?? (level - 10) * 20
/** How hard the old cards are is unknown, FSRS corrects it by the answers */
const OLD_CARD_DIFFICULTY = 5

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const toDate = (value) => (value ? new Date(value) : new Date(NaN))

/** null for a card that has never been learned */
const getMemory = ({ level, stability, difficulty }) => {
	if (stability) return { stability, difficulty }
	return level > FIRST_LEVEL ? { stability: getOldInterval(+level), difficulty: OLD_CARD_DIFFICULTY } : null
}

export const getDayStart = (date) => {
	const day = new Date(date)
	day.setHours(day.getHours() - DAY_START_HOUR)
	day.setHours(DAY_START_HOUR, 0, 0, 0)
	return day
}

/** '2026-12-29' by the clock of the device */
export const getDayKey = (date) => {
	const day = getDayStart(date)
	const pad = (number) => String(number).padStart(2, '0')
	return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

/** Rounded, because a day lasts 23 or 25 hours when the clocks change */
const getDaysPassed = (card, now) => Math.max(0, Math.round((getDayStart(now) - getDayStart(toDate(card.date))) / DAY) || 0)

/** Days between the last review and the next one */
export const getInterval = (card) => {
	const memory = getMemory(card)
	return memory ? Math.min(MAX_INTERVAL, Math.max(1, Math.round(model.nextInterval(memory, DESIRED_RETENTION)))) : 0
}

const rate = (card, rating, now) => {
	const { stability, difficulty } = model.step({ memoryState: getMemory(card), rating, elapsedDays: getDaysPassed(card, now) })
	return { stability, difficulty, date: now.toISOString() }
}

/** Fields to save when a card is forgotten: it stays due until it is learned again */
export const getForgottenProgress = (card, now = new Date()) => ({
	...rate(card, Rating.Again, now),
	level: Math.max(FIRST_LEVEL, card.level - 1),
	isLapsed: true
})

/** Fields to save when a card is learned. After a mistake in the same session the memory state is already updated */
export const getLearnedProgress = (card, { isForgotten = false, now = new Date() } = {}) => ({
	...(isForgotten ? { date: now.toISOString() } : rate(card, Rating.Good, now)),
	level: card.level + 1,
	isLapsed: false
})

export const getNewProgress = (now = new Date()) => ({
	level: FIRST_LEVEL,
	date: now.toISOString(),
	stability: null,
	difficulty: null,
	isLapsed: false
})

/** Everything an answer changes, to be able to undo it */
export const pickProgress = ({ level, date = null, stability = null, difficulty = null, isLapsed = false }) => ({
	level,
	date,
	stability,
	difficulty,
	isLapsed
})

/** Progress from an exported file, which may have been edited by hand. null if there is nothing to restore */
export const parseProgress = ({ level, date, stability, difficulty, isLapsed } = {}) => {
	if (!Number.isInteger(level) || level < FIRST_LEVEL) return null
	const hasMemory = Number.isFinite(stability) && stability > 0 && difficulty >= 1 && difficulty <= 10
	return pickProgress({
		level,
		date: typeof date === 'string' && !Number.isNaN(Date.parse(date)) ? date : null,
		...(hasMemory && { stability, difficulty }),
		isLapsed: isLapsed === true
	})
}

/** A mistake in a card known before gives more than this, the first answer to a new card gives less */
const HARD_DIFFICULTY = 7
/** Remembered for so many days, a card is not hard any more */
const HARD_MAX_STABILITY = 21

/** Forgotten after it was known and not remembered well since. Correct answers hardly lower the difficulty, so stability decides when it is over */
export const isHardCard = ({ difficulty, stability }) => difficulty >= HARD_DIFFICULTY && stability < HARD_MAX_STABILITY

/** Milliseconds until the card is due again, 0 if it is due already */
export const getTimeUntilDue = (card, now = new Date()) => {
	if (card.level <= FIRST_LEVEL || card.isLapsed) return 0
	const due = getDayStart(toDate(card.date))
	due.setDate(due.getDate() + getInterval(card))
	return Math.max(0, due - now || 0) // a card without a date gives NaN
}

/** Most forgotten first; every fourth card is a new one, so a long queue does not block new words */
export const orderForStudy = (cards, now = new Date()) => {
	const getRecallChance = (card) => (card.isLapsed ? 0 : model.forgettingCurve(getMemory(card), getDaysPassed(card, now)))
	const newCards = cards.filter((card) => !getMemory(card))
	const reviews = cards
		.filter(getMemory)
		.map((card) => ({ card, chance: getRecallChance(card) }))
		.sort((a, b) => a.chance - b.chance)
		.map(({ card }) => card)

	const ordered = []
	while (reviews.length || newCards.length) ordered.push(...reviews.splice(0, 3), ...newCards.splice(0, 1))
	return ordered
}

export const formatTimeLeft = (ms) => {
	if (ms >= DAY) return `${Math.floor(ms / DAY)} d`
	if (ms >= HOUR) return `${Math.floor(ms / HOUR)} h`
	return `${Math.max(1, Math.floor(ms / MINUTE))} min`
}

/** 'learn' | 'known' | 'learned' by the level alone */
export const getLevelState = (level) => {
	if (level <= FIRST_LEVEL) return 'learn'
	return level <= MAX_KNOWN_LEVEL ? 'known' : 'learned'
}

/** The same three states for the counters and lists: a card that is due is always 'learn' */
export const getCardState = (card, now) => (getTimeUntilDue(card, now) ? getLevelState(card.level) : 'learn')
