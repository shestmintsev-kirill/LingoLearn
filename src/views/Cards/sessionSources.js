import { until } from '@vueuse/core'
import { computed, ref } from 'vue'
import { getForgottenProgress, getLearnedProgress, pickProgress } from '@/helpers/cardSchedule'
import { dropSession, loadSession, saveSession } from '@/helpers/savedSession'
import { getStudySessionSizePreference } from '@/helpers/studySession'
import { ALL_TOPICS } from '@/helpers/topics'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'
import { useAuthStore } from '@/stores/auth'
import { useCardsStore } from '@/stores/cards'
import { usePracticeStore } from '@/stores/practice'
import { useStatsStore } from '@/stores/stats'
import { useTopicsStore } from '@/stores/topics'

/*
 * A source tells where a session takes its cards from and what its answers change:
 *   cards        — cards that may be shown, a learned one leaves the list
 *   open, next   — the saved state or the cards of a new session
 *   save, clear  — keep the unfinished session on the device
 *   forget       — the first mistake in a card
 *   learn        — the second correct answer, returns what restore needs
 *   restore      — takes the last answer back
 */

const getSessionSize = () => getStudySessionSizePreference(useAuthStore().user?.uid)

/** Cards that are due. The answers change their levels and dates */
const useDueCards = () => {
	const cardsStore = useCardsStore()
	const statsStore = useStatsStore()
	const topicsStore = useTopicsStore()

	const topic = ref(ALL_TOPICS)
	const dueCards = computed(() => topicsStore.getDueCards(topic.value))
	const next = () => cardsStore.pickSession(getSessionSize(), dueCards.value)

	const saveCard = async (id, body) => {
		try {
			await cardsStore.updateCard(id, body)
		} catch (error) {
			reportError(error, 'study.save')
			snackBar.error('Something went wrong')
		}
	}
	/** Firestore applies the change locally at once, so there is no need to wait for the server */
	const saveUntilDue = (id, body, isDue) => {
		const isCardDue = () => cardsStore.getToLearnCards.some((card) => card.id === id)
		return Promise.race([saveCard(id, body), until(isCardDue).toBe(isDue)])
	}

	return {
		isPractice: false,
		topic,
		cards: computed(() => cardsStore.getToLearnCards),
		getMoreCount: () => dueCards.value.length,
		open: () => {
			const saved = loadSession()
			if (saved) {
				topic.value = topicsStore.resolveTopic(saved.topic)
				return saved
			}
			// Opened by the shortcut of the installed app. With nothing due in the topic all cards are better than an empty screen
			if (topicsStore.getDueCards(topicsStore.studyTopic).length) topic.value = topicsStore.studyTopic
			return { sessionCardIds: next() }
		},
		next,
		save: (state) => saveSession({ ...state, topic: topic.value }),
		clear: dropSession,
		close: () => {},
		forget: (card) => {
			saveCard(card.id, getForgottenProgress(card))
		},
		learn: async (card) => {
			const isForgotten = Boolean(card.isForgotten)
			const statsRecord = statsStore.addLearned({ hasMistake: isForgotten })
			await saveUntilDue(card.id, getLearnedProgress(card, { isForgotten }), false)
			return statsRecord
		},
		restore: async (card, statsRecord) => {
			const progress = pickProgress(card)
			const stored = cardsStore.getCards.find(({ id }) => id === card.id)
			const isChanged = stored && (stored.level !== progress.level || (stored.date ?? null) !== progress.date)
			if (isChanged) await saveUntilDue(card.id, progress, true)
			if (statsRecord) statsStore.undoLearned(statsRecord)
		}
	}
}

/** Chosen cards, due or not. Nothing is saved, and the usual session waits in the storage untouched */
const usePracticeCards = () => {
	const cardsStore = useCardsStore()
	const practiceStore = usePracticeStore()

	/** Their due date does not change, so they have to be put aside by hand */
	const learnedIds = ref([])
	const pick = () => practiceStore.cardIds.slice(0, getSessionSize() ?? undefined)
	/** Some may have been deleted since the practice began */
	const getRestIds = (sessionCardIds) => {
		const existing = new Set(cardsStore.getCards.map(({ id }) => id))
		return practiceStore.cardIds.filter((id) => existing.has(id) && !sessionCardIds.includes(id))
	}

	return {
		isPractice: true,
		topic: ref(ALL_TOPICS),
		cards: computed(() => cardsStore.getCards.filter(({ id }) => !learnedIds.value.includes(id))),
		getMoreCount: (sessionCardIds) => getRestIds(sessionCardIds).length,
		open: () => ({ sessionCardIds: pick() }),
		next: (sessionCardIds) => {
			practiceStore.start(getRestIds(sessionCardIds))
			learnedIds.value = []
			return pick()
		},
		save: () => {},
		clear: () => {},
		close: practiceStore.stop,
		forget: () => {},
		learn: async ({ id }) => {
			learnedIds.value.push(id)
		},
		restore: async (card) => {
			learnedIds.value = learnedIds.value.filter((id) => id !== card.id)
		}
	}
}

export const useSessionSource = () => (usePracticeStore().cardIds.length ? usePracticeCards() : useDueCards())
