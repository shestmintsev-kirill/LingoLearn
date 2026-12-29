/** A real topic is never blank, so these two cannot be mistaken for one */
export const ALL_TOPICS = ''
export const NO_TOPIC = ' '

const cleanName = (name) => (typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '')

/** "Food" and "food" are the same topic */
export const getTopicKey = (name) => cleanName(name).toLowerCase()

/** Clean names without repeats. A name that is known already keeps its spelling */
export const normalizeTopics = (names, knownNames = []) => {
	if (!Array.isArray(names)) return []
	const known = new Map(knownNames.map((name) => [getTopicKey(name), name]))
	const result = new Map()
	names.forEach((name) => {
		const key = getTopicKey(name)
		if (key && !result.has(key)) result.set(key, known.get(key) ?? cleanName(name))
	})
	return [...result.values()]
}

/** The order and the spelling do not matter */
export const isSameTopics = (names, otherNames) => {
	const getKeys = (list) => normalizeTopics(list).map(getTopicKey).sort().join('\n')
	return getKeys(names) === getKeys(otherNames)
}

export const getCardTopics = (card) => normalizeTopics(card.topics)

/** Topics exist only on cards: [{ name, count }] in alphabetical order */
export const listTopics = (cards) => {
	const topics = new Map()
	cards.forEach((card) =>
		getCardTopics(card).forEach((name) => {
			const key = getTopicKey(name)
			const topic = topics.get(key) ?? { name, count: 0 }
			topic.count++
			topics.set(key, topic)
		})
	)
	return [...topics.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export const filterCardsByTopic = (cards, topic) => {
	if (topic === ALL_TOPICS) return cards
	if (topic === NO_TOPIC) return cards.filter((card) => !getCardTopics(card).length)
	const key = getTopicKey(topic)
	return cards.filter((card) => getCardTopics(card).some((name) => getTopicKey(name) === key))
}

/** Topics that all of the cards have, and those that only some of them have */
export const getSharedTopics = (cards) => {
	const topics = listTopics(cards)
	return {
		selected: topics.filter(({ count }) => count === cards.length).map(({ name }) => name),
		partial: topics.filter(({ count }) => count < cards.length).map(({ name }) => name)
	}
}

/** Selected topics are added to the card, partial ones stay as they are on it, the rest are taken away */
export const applySharedTopics = (card, { selected, partial }) => {
	const partialKeys = new Set(partial.map(getTopicKey))
	return normalizeTopics([...getCardTopics(card).filter((name) => partialKeys.has(getTopicKey(name))), ...selected])
}

/** Without a new name the topic is taken away. A name in use merges the two topics */
export const renameCardTopic = (card, name, newName = '') => {
	const key = getTopicKey(name)
	return normalizeTopics(getCardTopics(card).map((topic) => (getTopicKey(topic) === key ? newName : topic)))
}
