import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { buildLearnCards } from '@/helpers/learnQueue'
import { toQueuedCard } from '@/helpers/savedSession'
import { shuffleArray } from '@/helpers/shuffle'
import { getSessionProgress } from '@/helpers/studySession'
import { useCardsStore } from '@/stores/cards'
import { useSessionSource } from './sessionSources'

/** The queue of a session: a card is learned after two correct answers, a forgotten one starts again */
export const useStudySession = () => {
	const cardsStore = useCardsStore()
	const source = useSessionSource()

	const sessionCardIds = ref([])
	const forgottenCards = ref([])
	/** Answered correctly once */
	const secondStepCards = ref([])
	/** Forgotten at least once in this session, shown at its end */
	const mistakeIds = ref([])

	/** The queue is shuffled on every change, but the card on the screen stays until it is answered */
	const currentCardId = ref(null)
	const answeredCardId = ref(null)
	const isAnswerOpen = ref(false)
	/** Number of cards once the session is over, null before that */
	const finishedTotal = ref(null)
	/** State before the last answer, null if there is nothing to undo */
	const lastAnswer = ref(null)
	/** The next card is being put in place, so its side is not to be touched */
	let isChanging = false

	const queue = computed(() =>
		buildLearnCards({
			toLearn: source.cards.value,
			sessionCardIds: sessionCardIds.value,
			forgottenCards: forgottenCards.value,
			secondStepCards: secondStepCards.value,
			firstCardId: currentCardId.value,
			lastCardId: answeredCardId.value,
			shuffleArray
		})
	)

	const firstSides = new Map()
	const isTranslateFirst = (id) => {
		if (!firstSides.has(id)) firstSides.set(id, Math.random() < 0.5)
		return firstSides.get(id)
	}
	const currentCard = computed(() => {
		const [card] = queue.value
		return card ? { ...card, isTranslateShow: card.isTranslateShow ?? isTranslateFirst(card.id) } : null
	})

	const isInSecondStep = (id) => secondStepCards.value.some((card) => card.id === id)

	const progress = computed(() => {
		const { total, done, label } = getSessionProgress(sessionCardIds.value, queue.value)
		// A card is done after two correct answers, so the first one counts as a half
		const halves = queue.value.filter(({ id }) => isInSecondStep(id)).length
		return { total, label, value: total ? (done + (halves / 2)) / total : 0 }
	})
	const moreCount = computed(() => source.getMoreCount(sessionCardIds.value))
	const mistakes = computed(() => {
		const cardsById = new Map(cardsStore.getCards.map((card) => [card.id, card]))
		return mistakeIds.value.map((id) => cardsById.get(id)).filter(Boolean)
	})

	const without = (cards, id) => cards.filter((card) => card.id !== id)

	const setState = (state) => {
		sessionCardIds.value = state.sessionCardIds ?? []
		forgottenCards.value = state.forgottenCards ?? []
		secondStepCards.value = state.secondStepCards ?? []
		mistakeIds.value = state.mistakeIds ?? []
	}

	const startNext = () => {
		const ids = source.next(sessionCardIds.value)
		setState({ sessionCardIds: ids })
		isAnswerOpen.value = false
		finishedTotal.value = null
		lastAnswer.value = null
	}

	const markLearned = async (card) => {
		forgottenCards.value = without(forgottenCards.value, card.id)
		if (!isInSecondStep(card.id)) {
			secondStepCards.value.push(toQueuedCard({ ...card, firstWasTranslate: card.isTranslateShow }))
			return
		}
		secondStepCards.value = without(secondStepCards.value, card.id)
		const saved = await source.learn(card)
		if (lastAnswer.value) lastAnswer.value.saved = saved
	}

	const markForgotten = (card) => {
		if (!mistakeIds.value.includes(card.id)) mistakeIds.value.push(card.id)
		// Only the first mistake of the session lowers the level
		if (!card.isForgotten) source.forget(card)
		if (forgottenCards.value.some(({ id }) => id === card.id)) return
		secondStepCards.value = without(secondStepCards.value, card.id)
		forgottenCards.value.push(toQueuedCard({ ...card, isForgotten: true, firstWasTranslate: undefined }))
	}

	const answer = async (isRight) => {
		const card = currentCard.value
		isChanging = true
		lastAnswer.value = {
			card,
			isRight,
			forgottenCards: [...forgottenCards.value],
			secondStepCards: [...secondStepCards.value],
			mistakeIds: [...mistakeIds.value],
			/** What the source needs to take the answer back */
			saved: undefined
		}
		answeredCardId.value = card.id
		currentCardId.value = null
		if (isRight) await markLearned(card)
		else markForgotten(card)
		currentCardId.value = queue.value[0]?.id ?? null
		isAnswerOpen.value = false
		await nextTick()
		isChanging = false
	}

	/** Brings the last card back with its answer open, so the right button can be pressed at once */
	const undo = async () => {
		const { card, saved, ...state } = lastAnswer.value
		isChanging = true
		lastAnswer.value = null
		await source.restore(card, saved)

		setState({ ...state, sessionCardIds: sessionCardIds.value })
		currentCardId.value = card.id
		answeredCardId.value = null
		finishedTotal.value = null
		isAnswerOpen.value = true
		await nextTick()
		isChanging = false
	}

	// Before the first card is chosen: without a session all due cards are in the queue, in another order
	setState(source.open())

	// Deleted here or on another device
	watch(
		() => cardsStore.getCards,
		(cards) => {
			const ids = new Set(cards.map(({ id }) => id))
			if (lastAnswer.value && !ids.has(lastAnswer.value.card.id)) lastAnswer.value = null
			const rest = sessionCardIds.value.filter((id) => ids.has(id))
			// An empty session means "all due cards", so the last ids are kept and the session completes
			if (rest.length && rest.length < sessionCardIds.value.length) sessionCardIds.value = rest
		}
	)

	watch(
		() => queue.value[0]?.id,
		(id) => {
			currentCardId.value = id ?? null
			// Deleted, or learned on another device: the next card starts from its front side
			if (!isChanging) isAnswerOpen.value = false
		},
		{ immediate: true }
	)

	watch(
		queue,
		(cards) => {
			if (finishedTotal.value !== null) return
			if (cards.length) {
				source.save({
					sessionCardIds: sessionCardIds.value,
					forgottenCards: forgottenCards.value,
					secondStepCards: secondStepCards.value,
					mistakeIds: mistakeIds.value
				})
				return
			}
			// All cards are deleted, or a snapshot is not ready yet: the session is not complete
			if (!cardsStore.getCards.length) return
			if (sessionCardIds.value.length) finishedTotal.value = sessionCardIds.value.length
			source.clear()
		},
		{ immediate: true }
	)

	onBeforeUnmount(source.close)

	return {
		isPractice: source.isPractice,
		topic: source.topic,
		queue,
		currentCard,
		isAnswerOpen,
		isInSecondStep,
		progress,
		mistakes,
		moreCount,
		finishedTotal,
		lastAnswer,
		startNext,
		answer,
		undo
	}
}
