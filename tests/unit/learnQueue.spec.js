import { buildLearnCards, getLearnTabBadgeCount } from '@/helpers/learnQueue'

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

	it('getLearnTabBadgeCount uses due count without session', () => {
		expect(
			getLearnTabBadgeCount({
				toLearn,
				stored: null,
				shuffleArray: identityShuffle
			})
		).toBe(3)
	})

	it('getLearnTabBadgeCount uses session remaining when active', () => {
		const stored = {
			sessionCardIds: ['a', 'b'],
			refreshCardsIds: [],
			secondStepCardsIds: []
		}
		const count = getLearnTabBadgeCount({
			toLearn: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
			stored,
			shuffleArray: identityShuffle
		})
		expect(count).toBe(2)
	})
})