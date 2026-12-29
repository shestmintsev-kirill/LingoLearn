import { describe, expect, it } from 'vitest'
import { buildLearnCards } from '@/helpers/learnQueue'

const identityShuffle = (arr) => [...arr]

describe('learnQueue', () => {
	const toLearn = [
		{ id: 'a', level: 1 },
		{ id: 'b', level: 1 },
		{ id: 'c', level: 1 }
	]

	it('buildLearnCards returns all when no session', () => {
		const result = buildLearnCards({
			toLearn,
			sessionCardIds: [],
			refreshCardsIds: [],
			secondStepCardsIds: [],
			shuffleArray: identityShuffle
		})
		expect(result.map((c) => c.id)).toEqual(['a', 'b', 'c'])
	})

	it('buildLearnCards respects session subset', () => {
		const result = buildLearnCards({
			toLearn,
			sessionCardIds: ['a', 'b'],
			refreshCardsIds: [],
			secondStepCardsIds: [],
			shuffleArray: identityShuffle
		})
		expect(result.map((c) => c.id)).toEqual(['a', 'b'])
	})

	it('buildLearnCards puts the requested card first wherever it is', () => {
		const getIds = (firstCardId) =>
			buildLearnCards({ toLearn, refreshCardsIds: [{ id: 'b' }], firstCardId, shuffleArray: identityShuffle }).map((c) => c.id)
		expect(getIds('b')).toEqual(['b', 'a', 'c'])
		expect(getIds('c')).toEqual(['c', 'a', 'b'])
		expect(getIds('missing')).toEqual(['a', 'c', 'b'])
	})

	it('buildLearnCards appends refresh and second step queues', () => {
		const result = buildLearnCards({
			toLearn,
			sessionCardIds: ['a', 'b', 'c'],
			refreshCardsIds: [{ id: 'b' }],
			secondStepCardsIds: [{ id: 'c' }],
			shuffleArray: identityShuffle
		})
		expect(result.map((c) => c.id)).toEqual(['a', 'b', 'c'])
	})

	it('buildLearnCards takes text and level from the card, not from its copy in the queue', () => {
		const [first] = buildLearnCards({
			toLearn: [{ id: 'a', level: 3, word: 'new' }],
			refreshCardsIds: [{ id: 'a', level: 4, word: 'old', isForgotten: true }],
			shuffleArray: identityShuffle
		})
		expect(first).toEqual({ id: 'a', level: 3, word: 'new', isForgotten: true })
	})

	it('buildLearnCards skips queued cards that are deleted or learned on another device', () => {
		const result = buildLearnCards({ toLearn, secondStepCardsIds: [{ id: 'gone' }], shuffleArray: identityShuffle })
		expect(result.map((c) => c.id)).toEqual(['a', 'b', 'c'])
	})

	it('buildLearnCards does not show the answered card twice in a row', () => {
		const getIds = (cards) =>
			buildLearnCards({ toLearn: cards, refreshCardsIds: cards, lastCardId: 'a', shuffleArray: identityShuffle }).map((c) => c.id)
		expect(getIds([{ id: 'a' }, { id: 'b' }])).toEqual(['b', 'a'])
		expect(getIds([{ id: 'a' }])).toEqual(['a'])
	})
})
