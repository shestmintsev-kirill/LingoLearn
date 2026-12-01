<template>
	<div
		class="q-pa-md card-wrapper"
		style="max-width: 90%"
	>
		<div
			v-if="sessionCardIds.length && sessionProgress.total"
			class="session-progress q-mb-sm"
		>
			<div class="row items-center justify-between q-mb-xs">
				<span class="text-caption text-grey-8 text-weight-medium">Session</span>
				<span class="text-caption text-grey-8">{{ sessionProgress.label }}</span>
			</div>
			<q-linear-progress
				:value="sessionProgressValue"
				color="secondary"
				track-color="grey-4"
				rounded
				size="8px"
			/>
		</div>
		<q-list
			class="shadow-5 border"
			separator
		>
			<div
				v-if="!sessionCardIds.length"
				class="absolute-top-right text-h4 q-mr-xs column items-end"
			>
				<q-badge
					rounded
					color="primary"
					:label="cardsStore.getToLearnCards?.length"
					class="q-ma-sm"
				/>
			</div>
			<q-slide-item
				class="border"
				right-color="red"
				@left="completeCard"
				@right="refreshCard"
			>
				<template
					v-slot:left
					v-if="isSecondShowing && !isEmptyCards"
				>
					<q-icon name="done" />
					Complete
				</template>
				<template
					v-slot:right
					v-if="isSecondShowing && !isEmptyCards"
				>
					Retry
					<q-icon name="undo" />
				</template>
				<transition
					appear
					enter-active-class="animated fadeIn"
					leave-active-class="animated fadeOut"
				>
					<Card
						:card="getCurrentCard"
						:cardIsExistInSecondStep="cardIsExistInSecondStep"
						:isSecondShowing="isSecondShowing"
						@clickHandler="cardClickHandler"
					/>
				</transition>
			</q-slide-item>
		</q-list>
		<CardBtns
			:card="getCurrentCard"
			@deleteHandler="cardDeleteHandler"
			@editAction="cardEditHandler"
		/>
	</div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useSpeakStore } from '@/stores/speak'
import { useTabsStore } from '@/stores/tabs'
import { useCardsStore } from '@/stores/cards'
import Card from './Card/Card.vue'
import CardBtns from './CardBtns/CardBtns.vue'
import helpers from '@/helpers'
import snackBar from '@/services/snackBar'
import { filterCardsBySession, getSessionProgress, pickSessionCardIds } from '@/helpers/studySession'

const speakStore = useSpeakStore()
const tabsStore = useTabsStore()
const cardsStore = useCardsStore()

const isSecondShowing = ref(false)
const refreshCardsIds = ref([])
const secondStepCardsIds = ref([])
const sessionCardIds = ref([])
const translateShowByCardId = ref({})
const currentIsTranslateShow = ref(false)

const dueCardsInSession = computed(() =>
	filterCardsBySession(cardsStore.getToLearnCards, sessionCardIds.value)
)

const learnCards = computed(() => {
	const pool = sessionCardIds.value.length ? dueCardsInSession.value : cardsStore.getToLearnCards
	const mainCardsStack = pool.filter(
		(card) => !refreshCardsIds.value.map((el) => el.id).includes(card.id) && !secondStepCardsIds.value.map((el) => el.id).includes(card.id)
	)
	const sessionRefresh = filterCardsBySession(refreshCardsIds.value, sessionCardIds.value)
	const sessionSecond = filterCardsBySession(secondStepCardsIds.value, sessionCardIds.value)
	const lastShuffleCards = helpers.shuffleArray([...sessionRefresh, ...sessionSecond])
	return [...mainCardsStack, ...lastShuffleCards]
})

const isEmptyCards = computed(() => !learnCards.value.length)
const sessionProgress = computed(() => getSessionProgress(sessionCardIds.value, learnCards.value))
const sessionProgressValue = computed(() => {
	const { total, done } = sessionProgress.value
	if (!total) return 0
	return done / total
})

const syncCurrentCardPresentation = (card) => {
	if (!card?.id) {
		currentIsTranslateShow.value = false
		return
	}
	if (typeof card.isTranslateShow === 'boolean') {
		currentIsTranslateShow.value = card.isTranslateShow
		return
	}
	if (translateShowByCardId.value[card.id] === undefined) {
		translateShowByCardId.value[card.id] = Math.random() < 0.5
	}
	currentIsTranslateShow.value = translateShowByCardId.value[card.id]
}

watch(
	() => learnCards.value[0]?.id,
	() => syncCurrentCardPresentation(learnCards.value[0]),
	{ immediate: true }
)

const getCurrentCard = computed(() => {
	const card = learnCards.value[0]
	if (!card) return {}
	return { ...card, id: card.id, isTranslateShow: currentIsTranslateShow.value }
})

watch(learnCards, (nv) => {
	if (!nv.length) {
		const sessionTotal = sessionCardIds.value.length
		const dueLeft = cardsStore.getToLearnCards?.length ?? 0
		if (sessionTotal) {
			const message =
				dueLeft > 0
					? `Session complete: ${sessionTotal} cards. Still to learn: ${dueLeft}`
					: `Session complete: ${sessionTotal} cards.`
			snackBar.success(message)
		}
		helpers.userLSStorageCards('delete')
		tabsStore.setTab('Home')
	} else {
		helpers.userLSStorageCards('set', {
			refreshCardsIds: refreshCardsIds.value,
			secondStepCardsIds: secondStepCardsIds.value,
			sessionCardIds: sessionCardIds.value
		})
	}
})

onMounted(() => {
	const stored = helpers.userLSStorageCards('get')
	if (stored) {
		refreshCardsIds.value = stored.refreshCardsIds ?? []
		secondStepCardsIds.value = stored.secondStepCardsIds ?? []
		sessionCardIds.value = stored.sessionCardIds ?? []
	} else if (cardsStore.getToLearnCards?.length) {
		sessionCardIds.value = pickSessionCardIds(cardsStore.getToLearnCards, null, helpers.shuffleArray)
		helpers.userLSStorageCards('set', {
			refreshCardsIds: [],
			secondStepCardsIds: [],
			sessionCardIds: sessionCardIds.value
		})
	}
	nextTick(() => {
		if (!getCurrentCard.value.isTranslateShow) {
			document.querySelector('.speakBtn')?.click()
		} // TODO Temp for iOS Safari. Calling first speech handler. Should improve!
	})
})

const completeCard = async ({ reset }) => {
	const completeCard = { ...getCurrentCard.value }

	const { cardInSecondStep } = setCardToSecondStep(getCurrentCard.value)
	refreshCardsIds.value = refreshCardsIds.value.filter((card) => card.id !== completeCard.id)

	if (!cardInSecondStep) {
		secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== completeCard.id)
		await cardsStore.updateCard(completeCard.id, {
			level: completeCard.level + 1,
			date: new Date().toISOString()
		})
	}

	if (!learnCards.value.length) return

	while (getCurrentCard.value?.id === completeCard.id && secondStepCardsIds.value.length > 1) {
		secondStepCardsIds.value = helpers.shuffleArray(secondStepCardsIds.value)
	}

	reset()
	isSecondShowing.value = false
}
const setCardToSecondStep = (card) => {
	if (!cardIsExistInSecondStep(card.id)) {
		secondStepCardsIds.value.push({ ...card, firstWasTranslate: card.isTranslateShow })
		return { cardInSecondStep: true }
	}
	return { cardInSecondStep: false }
}
const refreshCard = async ({ reset }) => {
	const refreshCard = { ...getCurrentCard.value }

	if (!cardIsExistInRefreshCards(refreshCard.id)) {
		// if (!cardIsExistInSecondStep(refreshCardId)) {
		const level = refreshCard.level > 1 ? refreshCard.level - 1 : 1
		await cardsStore.updateCard(refreshCard.id, { level })
		// }  // until test on my own

		secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== refreshCard.id)
		delete refreshCard.firstWasTranslate
		refreshCardsIds.value.push(refreshCard)
	}

	while (getCurrentCard.value?.id === refreshCard.id && refreshCardsIds.value.length > 1) {
		refreshCardsIds.value = helpers.shuffleArray(refreshCardsIds.value)
	}

	reset()
	isSecondShowing.value = false
}
const cardClickHandler = (currentStateOfCard) => {
	if (currentStateOfCard.value === 'translate' && !isSecondShowing.value) speakStore.speak(getCurrentCard.value?.word)
	isSecondShowing.value ||= true
}
const cardDeleteHandler = (cardId) => {
	secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== cardId)
	refreshCardsIds.value = refreshCardsIds.value.filter((card) => card.id !== cardId)
	sessionCardIds.value = sessionCardIds.value.filter((id) => id !== cardId)
	isSecondShowing.value = false
}
const cardEditHandler = (updCard) => {
	const { word, translate, example } = updCard
	const updFn = (card => {
		if (card.id === updCard.id) return { ...card, word, translate, example }
		return card
	})
	secondStepCardsIds.value = secondStepCardsIds.value.map(updFn)
	refreshCardsIds.value = refreshCardsIds.value.map(updFn)
	snackBar.success('Card was edited')
}
const cardIsExistInSecondStep = (id) => secondStepCardsIds.value.map((card) => card.id).includes(id)
const cardIsExistInRefreshCards = (id) => refreshCardsIds.value.map((card) => card.id).includes(id)
</script>

<style lang="scss" scoped>
.card-wrapper {
	margin: auto;
}
</style>
