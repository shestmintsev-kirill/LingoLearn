import { filterCardsBySession } from '@/helpers/studySession'

/**
 * Cards not answered yet, then the shuffled queues of cards to show again.
 * firstCardId keeps its place on top, lastCardId (just answered) is not shown twice in a row.
 */
export const buildLearnCards = ({
	toLearn = [],
	sessionCardIds = [],
	refreshCardsIds = [],
	secondStepCardsIds = [],
	firstCardId = null,
	lastCardId = null,
	shuffleArray
}) => {
	const pool = sessionCardIds.length ? filterCardsBySession(toLearn, sessionCardIds) : toLearn
	const refreshIds = new Set(refreshCardsIds.map((card) => card.id))
	const secondIds = new Set(secondStepCardsIds.map((card) => card.id))
	const mainCardsStack = pool.filter((card) => !refreshIds.has(card.id) && !secondIds.has(card.id))
	// Queues hold copies: the text and level come from the card itself, a card deleted or learned elsewhere is skipped
	const poolById = new Map(pool.map((card) => [card.id, card]))
	const repeatedCards = [...refreshCardsIds, ...secondStepCardsIds]
		.filter(({ id }) => poolById.has(id))
		.map((copy) => ({ ...copy, ...poolById.get(copy.id) }))
	const lastShuffleCards = shuffleArray(repeatedCards)
	const queue = [...mainCardsStack, ...lastShuffleCards]
	const firstCard = firstCardId && queue.find((card) => card.id === firstCardId)
	if (firstCard) return [firstCard, ...queue.filter((card) => card !== firstCard)]
	if (queue.length > 1 && queue[0].id === lastCardId) queue.push(queue.shift())
	return queue
}
