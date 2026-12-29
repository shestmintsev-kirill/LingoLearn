import { describe, expect, it } from 'vitest'
import { applySharedTopics, filterCardsByTopic, getSharedTopics, listTopics, NO_TOPIC, normalizeTopics, renameCardTopic } from '@/helpers/topics'

const apple = { id: 'apple', topics: ['food', 'garden'] }
const bread = { id: 'bread', topics: ['Food '] }
const dog = { id: 'dog' }
const cards = [apple, bread, dog]

describe('topics', () => {
	it('are the same whatever the case and spaces, and keep the known spelling', () => {
		expect(normalizeTopics([' Food', 'food', 'street   food', '', 5], ['FOOD'])).toEqual(['FOOD', 'street food'])
		expect(listTopics(cards)).toEqual([
			{ name: 'food', count: 2 },
			{ name: 'garden', count: 1 }
		])
		expect(filterCardsByTopic(cards, 'FOOD')).toEqual([apple, bread])
	})

	it('a card may have none or a broken value', () => {
		expect(filterCardsByTopic([...cards, { id: 'odd', topics: 'food' }], NO_TOPIC).map(({ id }) => id)).toEqual(['dog', 'odd'])
	})

	it('changed for several cards at once, the ones left alone stay where they were', () => {
		expect(getSharedTopics([apple, bread])).toEqual({ selected: ['food'], partial: ['garden'] })
		const shared = { selected: ['work'], partial: ['garden'] } // food is taken away, work is added
		expect(applySharedTopics(apple, shared)).toEqual(['garden', 'work'])
		expect(applySharedTopics(bread, shared)).toEqual(['work'])
	})

	it('renamed into another topic of the card do not repeat', () => {
		expect(renameCardTopic(apple, 'Garden', 'food')).toEqual(['food'])
		expect(renameCardTopic(apple, 'Garden')).toEqual(['food'])
	})
})
