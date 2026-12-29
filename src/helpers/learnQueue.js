import { filterCardsBySession, getSessionProgress, hasUnfinishedSession } from '@/helpers/studySession'

export const buildLearnCards = ({
	toLearn = [],
	sessionCardIds = [],
	refreshCardsIds = [],
	secondStepCardsIds = [],
	firstCardId = null,
	shuffleArray
}) => {
	const pool = sessionCardIds.length ? filterCardsBySession(toLearn, sessionCardIds) : toLearn
	const refreshIds = new Set(refreshCardsIds.map((card) => card.id))
	const secondIds = new Set(secondStepCardsIds.map((card) => card.id))
	const mainCardsStack = pool.filter((card) => !refreshIds.has(card.id) && !secondIds.has(card.id))
	const sessionRefresh = filterCardsBySession(refreshCardsIds, sessionCardIds)
	const sessionSecond = filterCardsBySession(secondStepCardsIds, sessionCardIds)
	const lastShuffleCards = shuffleArray([...sessionRefresh, ...sessionSecond])
	const queue = [...mainCardsStack, ...lastShuffleCards]
	const firstCard = firstCardId && queue.find((card) => card.id === firstCardId)
	return firstCard ? [firstCard, ...queue.filter((card) => card !== firstCard)] : queue
}

export const getLearnTabBadgeCount = ({ toLearn, stored, shuffleArray }) => {
	const dueLength = toLearn?.length ?? 0
	if (!dueLength) return 0
	if (!stored || !hasUnfinishedSession(stored) || !stored.sessionCardIds?.length) {
		return dueLength
	}
	const learnCards = buildLearnCards({
		toLearn,
		sessionCardIds: stored.sessionCardIds,
		refreshCardsIds: stored.refreshCardsIds ?? [],
		secondStepCardsIds: stored.secondStepCardsIds ?? [],
		shuffleArray
	})
	const { remaining } = getSessionProgress(stored.sessionCardIds, learnCards)
	return Math.max(remaining, 0) || dueLength
}