import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import helpers from '@/helpers'
import {
	ALL_TOPICS,
	applySharedTopics,
	filterCardsByTopic,
	getCardTopics,
	getTopicKey,
	listTopics,
	NO_TOPIC,
	normalizeTopics,
	renameCardTopic
} from '@/helpers/topics'
import { useAuthStore } from './auth'
import { useCardsStore } from './cards'
import { useProfilesStore } from './profiles'

/** Topics of the active profile. They live on the cards, so a topic without cards disappears */
export const useTopicsStore = defineStore('topics', () => {
	const authStore = useAuthStore()
	const cardsStore = useCardsStore()
	const profilesStore = useProfilesStore()

	const topics = computed(() => listTopics(cardsStore.getCards))
	const names = computed(() => topics.value.map(({ name }) => name))

	/** The topic as it is written now, or all topics if it is gone */
	const resolveTopic = (topic) => {
		if (topic === ALL_TOPICS || topic === NO_TOPIC) return topic
		return names.value.find((name) => getTopicKey(name) === getTopicKey(topic)) ?? ALL_TOPICS
	}

	// The topic to learn is remembered on the device for every profile
	const storageKey = computed(() => `studyTopic_${authStore.user?.uid}_${profilesStore.activeProfileId}`)
	const savedStudyTopic = ref(ALL_TOPICS)
	watch(
		storageKey,
		(key) => {
			savedStudyTopic.value = localStorage.getItem(key) ?? ALL_TOPICS
		},
		{ immediate: true, flush: 'sync' }
	)
	const studyTopic = computed({
		get: () => resolveTopic(savedStudyTopic.value),
		set: (topic) => {
			savedStudyTopic.value = topic
			localStorage.setItem(storageKey.value, topic)
		}
	})

	const getDueCards = (topic) => filterCardsByTopic(cardsStore.getToLearnCards, topic)

	const saveTopics = (cards, getTopics) => {
		const changes = cards
			.map((card) => ({ id: card.id, topics: normalizeTopics(getTopics(card), names.value), before: getCardTopics(card) }))
			.filter(({ topics: after, before }) => after.join('\n') !== before.join('\n'))
			.map(({ id, topics: after }) => ({ id, body: { topics: after } }))
		return cardsStore.updateCards(changes)
	}

	/** See getSharedTopics */
	const setTopics = (cards, shared) => saveTopics(cards, (card) => applySharedTopics(card, shared))

	const renameTopic = async (name, newName) => {
		const cards = filterCardsByTopic(cardsStore.getCards, name)
		// Another spelling of the same topic must win over the known one
		const isRespelled = getTopicKey(name) === getTopicKey(newName)
		const [target] = normalizeTopics([newName], isRespelled ? [] : names.value)
		if (!target || target === name) return

		const isStudied = studyTopic.value === name
		const session = helpers.userLSStorageCards('get')
		await cardsStore.updateCards(cards.map((card) => ({ id: card.id, body: { topics: renameCardTopic(card, name, target) } })))
		if (isStudied) studyTopic.value = target
		if (session && getTopicKey(session.topic) === getTopicKey(name)) helpers.userLSStorageCards('set', { ...session, topic: target })
	}

	const removeTopic = (name) =>
		cardsStore.updateCards(
			filterCardsByTopic(cardsStore.getCards, name).map((card) => ({ id: card.id, body: { topics: renameCardTopic(card, name) } }))
		)

	return { topics, names, studyTopic, resolveTopic, getDueCards, setTopics, renameTopic, removeTopic }
})
