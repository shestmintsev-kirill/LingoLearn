<template>
	<div
		ref="pageRef"
		class="cards-page column q-pa-md"
	>
		<div
			v-if="sessionCardIds.length && sessionProgress.total"
			ref="headerRef"
			class="cards-page__header session-progress q-mb-sm"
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
		<div
			ref="deckRef"
			class="cards-page__deck relative-position"
			:style="deckStyle"
		>
			<div
				v-if="!sessionCardIds.length"
				class="absolute-top-right z-top"
			>
				<q-badge
					rounded
					color="primary"
					:label="cardsStore.getToLearnCards?.length"
					class="q-ma-sm"
				/>
			</div>
			<q-list
				class="shadow-5 border study-card-list"
			>
				<q-slide-item
					class="study-slide-item"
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
					<div class="study-card-slot">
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
					</div>
				</q-slide-item>
			</q-list>
		</div>
		<CardBtns
			class="cards-page__actions"
			:card="getCurrentCard"
			@editAction="cardEditHandler"
			@deleteAction="cardDeleteHandler"
		/>
	</div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useSpeakStore } from '@/stores/speak'
import { useTabsStore } from '@/stores/tabs'
import { useCardsStore } from '@/stores/cards'
import Card from './Card/Card.vue'
import CardBtns from './CardBtns/CardBtns.vue'
import helpers from '@/helpers'
import snackBar from '@/services/snackBar'
import { buildLearnCards } from '@/helpers/learnQueue'
import { getSessionProgress, pickSessionCardIds } from '@/helpers/studySession'

const speakStore = useSpeakStore()
const tabsStore = useTabsStore()
const cardsStore = useCardsStore()

const isSecondShowing = ref(false)
const refreshCardsIds = ref([])
const secondStepCardsIds = ref([])
const sessionCardIds = ref([])
const translateShowByCardId = ref({})
const currentIsTranslateShow = ref(false)
const pageRef = ref(null)
const headerRef = ref(null)
const deckRef = ref(null)
const deckHeightPx = ref(0)

const TAB_BAR_CLEARANCE_PX = 88
/** Shell scrollHeight vs viewport — not captured when layoutPadTop === pageTop */
const SHELL_SCROLL_SLACK_PX = 8

const deckStyle = computed(() => (deckHeightPx.value > 0 ? { height: `${deckHeightPx.value}px` } : undefined))

let deckMeasureRaf = null
let layoutDeferCount = 0
let pageResizeObserver = null
const LAYOUT_DEFER_MAX = 120

const settleShellScrollOverflow = () => {
	requestAnimationFrame(() => {
		requestAnimationFrame(() => {
			const shellAfter = document.querySelector('.app-shell--tabs')
			if (!shellAfter) return
			const overflowAfter = shellAfter.scrollHeight - shellAfter.clientHeight
			if (overflowAfter > 1 && deckHeightPx.value - overflowAfter >= 260) {
				deckHeightPx.value -= Math.ceil(overflowAfter)
			}
		})
	})
}

const applyDeckHeight = () => {
	deckMeasureRaf = null
	const pageEl = pageRef.value
	const deckEl = deckRef.value
	if (!pageEl || !deckEl) return

	const pageRect = pageEl.getBoundingClientRect()
	const actionsEl = pageEl.querySelector('.cards-page__actions')
	const actionsHeight = actionsEl?.getBoundingClientRect().height ?? 0
	const safeBottom = Number.parseFloat(
		getComputedStyle(document.documentElement).getPropertyValue('env(safe-area-inset-bottom)') || '0'
	)

	const deckTopProbe = deckEl.getBoundingClientRect().top
	const layoutPage = pageEl.closest('.layout-page')
	const layoutPageVisible = !layoutPage || getComputedStyle(layoutPage).display !== 'none'
	const layoutReady = layoutPageVisible && actionsHeight > 0 && deckTopProbe > 0 && pageRect.height > 0
	if (!layoutReady) {
		layoutDeferCount += 1
		if (layoutDeferCount < LAYOUT_DEFER_MAX) {
			scheduleMeasureDeckHeight()
		}
		return
	}
	layoutDeferCount = 0

	const deckTop = deckEl.getBoundingClientRect().top
	const pageStyle = getComputedStyle(pageEl)
	const pagePadBottom = Number.parseFloat(pageStyle.paddingBottom) || 0
	const layoutPadBottom = layoutPage
		? Number.parseFloat(getComputedStyle(layoutPage).paddingBottom) || TAB_BAR_CLEARANCE_PX
		: TAB_BAR_CLEARANCE_PX
	const layoutPadTop = layoutPage ? Number.parseFloat(getComputedStyle(layoutPage).paddingTop) || 0 : 0
	const scrollSlack = Math.max(
		SHELL_SCROLL_SLACK_PX,
		Math.max(0, Math.ceil(layoutPadTop - pageRect.top))
	)
	const available =
		window.innerHeight -
		deckTop -
		actionsHeight -
		pagePadBottom -
		layoutPadBottom -
		safeBottom -
		scrollSlack
	const next = Math.max(260, Math.floor(available))
	const prev = deckHeightPx.value
	const applied = Math.abs(next - prev) > 1

	if (!applied) {
		if (deckHeightPx.value <= 0 && next > 0) deckHeightPx.value = next
		return
	}
	// Do not grow deck by scroll slack after post-settle trim
	if (prev > 0 && next > prev && next - prev <= SHELL_SCROLL_SLACK_PX + 1) return
	deckHeightPx.value = next
	settleShellScrollOverflow()
}

const attachPageResizeObserver = () => {
	const el = pageRef.value
	if (!el || pageResizeObserver) return
	pageResizeObserver = new ResizeObserver((entries) => {
		const { width, height } = entries[0]?.contentRect ?? {}
		if (width > 0 && height > 0) scheduleMeasureDeckHeight()
	})
	pageResizeObserver.observe(el)
}

const scheduleMeasureDeckHeight = () => {
	if (deckMeasureRaf !== null) return
	deckMeasureRaf = requestAnimationFrame(applyDeckHeight)
}

const learnCards = computed(() =>
	buildLearnCards({
		toLearn: cardsStore.getToLearnCards,
		sessionCardIds: sessionCardIds.value,
		refreshCardsIds: refreshCardsIds.value,
		secondStepCardsIds: secondStepCardsIds.value,
		shuffleArray: helpers.shuffleArray
	})
)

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
		// Firestore snapshot not ready yet — avoid false "session complete" on reload
		if (!cardsStore.getCards.length) return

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

// Show the next card from its front side as soon as the current one is deleted
watch(
	() => cardsStore.getCards.length,
	(count, prevCount) => {
		if (count < prevCount) isSecondShowing.value = false
	}
)

watch(sessionProgressValue, () => nextTick(() => scheduleMeasureDeckHeight()))

onMounted(() => {
	layoutDeferCount = 0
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
		attachPageResizeObserver()
		scheduleMeasureDeckHeight()
		if (!getCurrentCard.value.isTranslateShow) {
			document.querySelector('.speakBtn')?.click()
		}
	})

	window.addEventListener('resize', onWindowResize, { passive: true })
	window.visualViewport?.addEventListener('resize', onWindowResize, { passive: true })
})

const onWindowResize = () => scheduleMeasureDeckHeight()

onBeforeUnmount(() => {
	pageResizeObserver?.disconnect()
	pageResizeObserver = null
	if (deckMeasureRaf !== null) cancelAnimationFrame(deckMeasureRaf)
	window.removeEventListener('resize', onWindowResize)
	window.visualViewport?.removeEventListener('resize', onWindowResize)
})

const completeCard = async ({ reset }) => {
	const completed = { ...getCurrentCard.value }

	const { cardInSecondStep } = setCardToSecondStep(getCurrentCard.value)
	refreshCardsIds.value = refreshCardsIds.value.filter((card) => card.id !== completed.id)

	if (!cardInSecondStep) {
		secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== completed.id)
		await cardsStore.updateCard(completed.id, {
			level: completed.level + 1,
			date: new Date().toISOString()
		})
	}

	if (!learnCards.value.length) return

	while (getCurrentCard.value?.id === completed.id && secondStepCardsIds.value.length > 1) {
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
	const refreshed = { ...getCurrentCard.value }

	if (!cardIsExistInRefreshCards(refreshed.id)) {
		const level = refreshed.level > 1 ? refreshed.level - 1 : 1
		await cardsStore.updateCard(refreshed.id, { level })

		secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== refreshed.id)
		delete refreshed.firstWasTranslate
		refreshCardsIds.value.push(refreshed)
	}

	while (getCurrentCard.value?.id === refreshed.id && refreshCardsIds.value.length > 1) {
		refreshCardsIds.value = helpers.shuffleArray(refreshCardsIds.value)
	}

	reset()
	isSecondShowing.value = false
}
const cardClickHandler = (currentStateOfCard) => {
	if (currentStateOfCard.value === 'translate' && !isSecondShowing.value) speakStore.speak(getCurrentCard.value?.word)
	isSecondShowing.value ||= true
}
const cardEditHandler = (updCard) => {
	const { word, translate, example } = updCard
	const updFn = (card) => {
		if (card.id === updCard.id) return { ...card, word, translate, example }
		return card
	}
	secondStepCardsIds.value = secondStepCardsIds.value.map(updFn)
	refreshCardsIds.value = refreshCardsIds.value.map(updFn)
	snackBar.success('Card was edited')
}
const cardDeleteHandler = (cardId) => {
	const restSessionIds = sessionCardIds.value.filter((id) => id !== cardId)
	// An empty session means "all due cards", so keep the last id and let the session complete
	if (restSessionIds.length) sessionCardIds.value = restSessionIds
	secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== cardId)
	refreshCardsIds.value = refreshCardsIds.value.filter((card) => card.id !== cardId)

	if (!cardsStore.getCards.length) {
		helpers.userLSStorageCards('delete')
		tabsStore.setTab('Home')
	}
}
const cardIsExistInSecondStep = (id) => secondStepCardsIds.value.map((card) => card.id).includes(id)
const cardIsExistInRefreshCards = (id) => refreshCardsIds.value.map((card) => card.id).includes(id)
</script>

<style lang="scss" scoped>
.cards-page {
	width: 100%;
	margin: 0 auto;
	box-sizing: border-box;
	flex: 1 1 auto;
	min-height: 0;
	display: flex;
	flex-direction: column;
}

.cards-page__actions {
	flex: 0 0 auto;
}

.study-card-list {
	height: 100%;
	padding: 0;
	margin: 0;
	background: $grey-1;
	overflow: hidden;
	border-radius: 15px;
}

.study-card-list :deep(.q-slide-item) {
	height: 100% !important;
	min-height: 100% !important;
	padding: 0;
	background: $grey-1;
}

.study-card-list :deep(.q-slide-item__content) {
	height: 100% !important;
	min-height: 100% !important;
	padding: 0 !important;
	background: $grey-1 !important;
}

.study-card-list :deep(.q-slide-item__left),
.study-card-list :deep(.q-slide-item__right) {
	min-height: 100%;
}

.study-card-slot {
	height: 100%;
	min-height: 100%;
	display: flex;
	flex-direction: column;
	background: $grey-1;

	:deep(.study-flashcard) {
		height: 100%;
		min-height: 100%;
	}
}
</style>