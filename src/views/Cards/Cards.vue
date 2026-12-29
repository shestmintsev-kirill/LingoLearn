<template>
	<div class="study">
		<header class="study__header">
			<q-btn
				flat
				class="icon-btn"
				:icon="iconClose"
				aria-label="Close session"
				@click="close"
			/>
			<template v-if="sessionProgress.total && !finishedSession">
				<q-linear-progress
					:value="sessionProgressValue"
					rounded
					size="12px"
					class="study__progress"
				/>
				<span class="study__counter">{{ sessionProgress.label }}</span>
			</template>
			<q-btn
				v-if="lastAnswer || (sessionProgress.total && !finishedSession)"
				flat
				class="icon-btn study__undo"
				:icon="iconUndo"
				aria-label="Undo last answer"
				:disable="!lastAnswer || isAnswering"
				@click="undoAnswer"
			/>
		</header>
		<div
			v-if="(isPractice || sessionTopic) && sessionProgress.total && !finishedSession"
			class="study__topic app-muted ellipsis"
		>
			{{ isPractice ? 'Practice: levels stay the same' : `Topic: ${sessionTopic}` }}
		</div>

		<section
			v-if="finishedSession"
			class="study__result"
			:class="{ 'study__result--list': mistakes.length }"
		>
			<div class="study__result-mark"><q-icon :name="iconCheck" /></div>
			<h1 class="app-title">{{ isPractice ? 'Practice complete' : 'Session complete' }}</h1>
			<p
				v-if="isPractice"
				class="app-muted"
			>
				{{ finishedSession.total }} {{ finishedSession.total === 1 ? 'card' : 'cards' }} practiced. Levels stay the same.
			</p>
			<p
				v-else
				class="app-muted"
			>
				{{ finishedSession.total }} {{ finishedSession.total === 1 ? 'card' : 'cards' }} done.
				{{ dueCount ? `${dueCount} still to learn` : 'Nothing left to learn' }}{{ sessionTopic ? ` in “${sessionTopic}”` : '' }}{{ dueCount ? '.' : ' for now.' }}
			</p>
			<p
				v-if="!isPractice && statsStore.streak.isTodayDone"
				class="study__streak"
			>
				<q-icon
					:name="iconStreak"
					size="22px"
				/>
				{{ statsStore.streak.length }}-day streak
			</p>
			<SessionMistakes
				v-if="mistakes.length"
				:cards="mistakes"
			/>
			<div class="study__result-actions">
				<q-btn
					v-if="nextCount"
					unelevated
					color="primary"
					class="btn-large"
					:label="isPractice ? 'Practice more' : 'Learn more'"
					@click="startNextSession"
				/>
				<q-btn
					:flat="!!nextCount"
					unelevated
					color="primary"
					class="btn-large"
					label="Done"
					@click="close"
				/>
			</div>
		</section>

		<section
			v-else-if="isEmptyCards"
			class="study__result"
		>
			<h1 class="app-title">Nothing to learn now</h1>
			<div class="study__result-actions">
				<q-btn
					unelevated
					color="primary"
					class="btn-large"
					label="Back to start"
					@click="tabsStore.setTab('Home')"
				/>
			</div>
		</section>

		<template v-else>
			<div
				class="study__deck"
				:style="{ '--deck-lift': isAnswering ? 1 : 0 }"
			>
				<div
					:key="layer"
					v-for="layer in Math.min(learnCards.length - 1, 2)"
					class="study__layer"
					:class="`study__layer--${layer}`"
				/>
				<div
					v-touch-pan.horizontal.prevent.mouse="panHandler"
					class="study__card"
					:class="{ 'study__card--dragging': isDragging }"
					:style="{ transform: `translateX(${dragX}px) rotate(${dragX * 0.03}deg)` }"
				>
					<Card
						ref="cardRef"
						v-model:typedText="typedText"
						:verdict="verdict"
						:card="getCurrentCard"
						:cardIsExistInSecondStep="cardIsExistInSecondStep"
						:isSecondShowing="isSecondShowing"
						@clickHandler="cardClickHandler"
						@check="checkTyped"
					/>
					<div
						class="study__verdict study__verdict--done"
						:style="{ opacity: getVerdictOpacity(1) }"
					>
						Got it
					</div>
					<div
						class="study__verdict study__verdict--again"
						:style="{ opacity: getVerdictOpacity(-1) }"
					>
						Again
					</div>
				</div>
			</div>

			<CardBtns
				:card="getCurrentCard"
				:disable="isAnswering"
				@editAction="snackBar.success('Card saved')"
				@deleteAction="cardDeleteHandler"
			/>

			<div class="study__answers">
				<q-btn
					v-if="!isSecondShowing"
					unelevated
					color="primary"
					class="study__answer btn-large"
					:label="typedText.trim() ? 'Check' : 'Show answer'"
					@click="typedText.trim() ? checkTyped() : cardRef.flip()"
				/>
				<template v-else>
					<q-btn
						unelevated
						class="study__answer study__answer--again btn-large"
						:class="{ 'study__answer--unlikely': verdict === 'right' }"
						:icon="iconRetry"
						label="Again"
						:disable="isAnswering"
						@click="answer(-1)"
					/>
					<q-btn
						unelevated
						class="study__answer study__answer--done btn-large"
						:class="{ 'study__answer--unlikely': verdict === 'wrong' }"
						:icon="iconCheck"
						label="Got it"
						:disable="isAnswering"
						@click="answer(1)"
					/>
				</template>
			</div>
		</template>
	</div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { until } from '@vueuse/core'
import { useAuthStore } from '@/stores/auth'
import { useSpeakStore } from '@/stores/speak'
import { useTabsStore } from '@/stores/tabs'
import { useCardsStore } from '@/stores/cards'
import { usePracticeStore } from '@/stores/practice'
import { useStatsStore } from '@/stores/stats'
import { useTopicsStore } from '@/stores/topics'
import Card from './Card/Card.vue'
import CardBtns from './CardBtns/CardBtns.vue'
import SessionMistakes from './SessionMistakes/SessionMistakes.vue'
import helpers from '@/helpers'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'
import { getForgottenProgress, getLearnedProgress, pickProgress } from '@/helpers/cardSchedule'
import { buildLearnCards } from '@/helpers/learnQueue'
import { holdKeyboard } from '@/helpers/keyboard'
import { ALL_TOPICS } from '@/helpers/topics'
import { checkAnswer, isSynonym } from '@/helpers/typedAnswer'
import { getSessionProgress, getStudySessionSizePreference } from '@/helpers/studySession'
import { iconCheck, iconClose, iconRetry, iconStreak, iconUndo } from '@/common/icons'

const SWIPE_THRESHOLD_PX = 90
const FLY_OUT_MS = 220

const authStore = useAuthStore()
const speakStore = useSpeakStore()
const tabsStore = useTabsStore()
const cardsStore = useCardsStore()
const topicsStore = useTopicsStore()
const statsStore = useStatsStore()
const practiceStore = usePracticeStore()

const isPractice = practiceStore.cardIds.length > 0

const isSecondShowing = ref(false)
const refreshCardsIds = ref([])
const secondStepCardsIds = ref([])
const sessionCardIds = ref([])
/** Forgotten at least once in this session, shown at its end */
const mistakeIds = ref([])
/** Answered in this practice. Their due date does not change, so they have to be put aside by hand */
const practicedIds = ref([])
const sessionTopic = ref(ALL_TOPICS)
const translateShowByCardId = ref({})
const currentIsTranslateShow = ref(false)
const cardRef = ref(null)
/** Shown instead of the cards once the session is over: { total } */
const finishedSession = ref(null)
const typedText = ref('')
/** What the app thinks of the typed word. Only a hint: the answer is still given by the user */
const verdict = ref(null)
const dragX = ref(0)
const isDragging = ref(false)
const isAnswering = ref(false)
/** State before the last answer, null if there is nothing to undo */
const lastAnswer = ref(null)
/** The queue is shuffled on every change, but the card on the screen stays until it is answered */
const currentCardId = ref(null)
const answeredCardId = ref(null)

const dueCards = computed(() => topicsStore.getDueCards(sessionTopic.value))
const dueCount = computed(() => dueCards.value.length)
/** Cards for one more session */
const nextCount = computed(() => (isPractice ? practiceStore.cardIds.length - sessionCardIds.value.length : dueCount.value))
const cardsToLearn = computed(() =>
	isPractice ? cardsStore.getCards.filter(({ id }) => !practicedIds.value.includes(id)) : cardsStore.getToLearnCards
)

const learnCards = computed(() =>
	buildLearnCards({
		toLearn: cardsToLearn.value,
		sessionCardIds: sessionCardIds.value,
		refreshCardsIds: refreshCardsIds.value,
		secondStepCardsIds: secondStepCardsIds.value,
		firstCardId: currentCardId.value,
		lastCardId: answeredCardId.value,
		shuffleArray: helpers.shuffleArray
	})
)

const isEmptyCards = computed(() => !learnCards.value.length)
const sessionProgress = computed(() => getSessionProgress(sessionCardIds.value, learnCards.value))
const sessionProgressValue = computed(() => {
	const { total, done } = sessionProgress.value
	if (!total) return 0
	// A card is done after two correct answers, so the first one counts as a half
	return (done + (secondStepCardsIds.value.length / 2)) / total
})

const mistakes = computed(() => {
	const cardsById = new Map(cardsStore.getCards.map((card) => [card.id, card]))
	return mistakeIds.value.map((id) => cardsById.get(id)).filter(Boolean)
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
	(id) => {
		currentCardId.value = id ?? null
		// Deleted, or learned on another device: the next card starts from its front side
		if (!isAnswering.value) isSecondShowing.value = false
		syncCurrentCardPresentation(learnCards.value[0])
	},
	{ immediate: true }
)

const getCurrentCard = computed(() => {
	const card = learnCards.value[0]
	return card ? { ...card, isTranslateShow: currentIsTranslateShow.value } : {}
})

watch(learnCards, (nv) => {
	if (finishedSession.value) return
	if (!nv.length) {
		// Firestore snapshot not ready yet — avoid false "session complete" on reload
		if (!cardsStore.getCards.length) return

		if (sessionCardIds.value.length) finishedSession.value = { total: sessionCardIds.value.length }
		if (!isPractice) helpers.userLSStorageCards('delete')
	} else if (!isPractice) {
		helpers.userLSStorageCards('set', {
			refreshCardsIds: refreshCardsIds.value,
			secondStepCardsIds: secondStepCardsIds.value,
			sessionCardIds: sessionCardIds.value,
			mistakeIds: mistakeIds.value,
			topic: sessionTopic.value
		})
	}
})

watch([isSecondShowing, currentCardId], ([isOpen]) => {
	if (isOpen) return
	typedText.value = ''
	verdict.value = null
})

const startSession = (limit) => {
	sessionCardIds.value = cardsStore.pickSession(limit, dueCards.value)
	helpers.userLSStorageCards('set', {
		refreshCardsIds: [],
		secondStepCardsIds: [],
		sessionCardIds: sessionCardIds.value,
		topic: sessionTopic.value
	})
}

const getSavedSessionSize = () => getStudySessionSizePreference(authStore.user?.uid)

const startPractice = () => {
	sessionCardIds.value = practiceStore.cardIds.slice(0, getSavedSessionSize() ?? undefined)
}

const startNextSession = () => {
	refreshCardsIds.value = []
	secondStepCardsIds.value = []
	mistakeIds.value = []
	isSecondShowing.value = false
	finishedSession.value = null
	lastAnswer.value = null
	if (speakStore.studyMode === 'typing') holdKeyboard()
	if (isPractice) {
		practiceStore.start(practiceStore.cardIds.filter((id) => !sessionCardIds.value.includes(id)))
		practicedIds.value = []
		startPractice()
	} else startSession(getSavedSessionSize())
}

const close = () => tabsStore.setTab(isPractice ? 'Library' : 'Home')

onMounted(() => {
	// The usual session stays in the storage and waits for its turn
	const stored = !isPractice && helpers.userLSStorageCards('get')
	if (isPractice) startPractice()
	else if (stored) {
		refreshCardsIds.value = stored.refreshCardsIds
		secondStepCardsIds.value = stored.secondStepCardsIds
		sessionCardIds.value = stored.sessionCardIds
		mistakeIds.value = stored.mistakeIds
		sessionTopic.value = topicsStore.resolveTopic(stored.topic)
	} else {
		// Opened by the shortcut of the installed app. With nothing due in the topic all cards are better than an empty screen
		if (topicsStore.getDueCards(topicsStore.studyTopic).length) sessionTopic.value = topicsStore.studyTopic
		if (dueCount.value) startSession(getSavedSessionSize())
	}

	window.addEventListener('keydown', keyHandler)
})

onBeforeUnmount(() => {
	window.removeEventListener('keydown', keyHandler)
	practiceStore.stop()
})

const keyHandler = (event) => {
	if (document.querySelector('.q-dialog') || event.target.closest?.('input')) return
	if (event.code === 'KeyZ' && (event.metaKey || event.ctrlKey)) undoAnswer()
	if (isEmptyCards.value || finishedSession.value) return
	if (event.key === ' ' && !event.target.closest?.('button')) {
		event.preventDefault()
		if (!isSecondShowing.value) cardRef.value.flip()
	}
	if (event.key === 'ArrowRight') answer(1)
	if (event.key === 'ArrowLeft') answer(-1)
}

const getVerdictOpacity = (direction) => Math.min(1, Math.max(0, (dragX.value * direction) / SWIPE_THRESHOLD_PX))

const panHandler = ({ offset, isFinal }) => {
	if (!isSecondShowing.value || isAnswering.value) return
	isDragging.value = !isFinal
	if (!isFinal) {
		dragX.value = offset.x
		return
	}
	if (Math.abs(offset.x) < SWIPE_THRESHOLD_PX) dragX.value = 0
	else answer(Math.sign(offset.x))
}

/** 1 — got it, -1 — again. The next card is put in place while this one is off the screen */
const answer = async (direction) => {
	if (!isSecondShowing.value || isAnswering.value) return
	isAnswering.value = true
	if (speakStore.studyMode === 'typing' && learnCards.value.length > 1) holdKeyboard()
	dragX.value = direction * window.innerWidth * 1.2
	await new Promise((resolve) => setTimeout(resolve, FLY_OUT_MS))
	rememberAnswer(direction)
	answeredCardId.value = getCurrentCard.value.id
	if (direction > 0) await completeCard()
	else refreshCard()
	currentCardId.value = learnCards.value[0]?.id ?? null
	isSecondShowing.value = false
	// Return without a transition
	isDragging.value = true
	dragX.value = 0
	await nextTick()
	requestAnimationFrame(() => {
		isDragging.value = false
		isAnswering.value = false
	})
}

const rememberAnswer = (direction) => {
	const card = getCurrentCard.value
	lastAnswer.value = {
		id: card.id,
		direction,
		progress: pickProgress(card),
		refreshCardsIds: [...refreshCardsIds.value],
		secondStepCardsIds: [...secondStepCardsIds.value],
		mistakeIds: [...mistakeIds.value],
		practicedIds: [...practicedIds.value],
		/** Set when the answer completes the card */
		statsRecord: null
	}
}

/** Brings the last card back with its answer open, so the right button can be pressed at once */
const undoAnswer = async () => {
	if (!lastAnswer.value || isAnswering.value) return
	isAnswering.value = true
	const { id, direction, progress, statsRecord, ...queues } = lastAnswer.value
	lastAnswer.value = null

	const stored = cardsStore.getCards.find((card) => card.id === id)
	const isChanged = !isPractice && stored && (stored.level !== progress.level || (stored.date ?? null) !== progress.date)
	if (isChanged) await saveUntilDue(id, progress, true)

	if (statsRecord) statsStore.undoLearned(statsRecord)
	refreshCardsIds.value = queues.refreshCardsIds
	mistakeIds.value = queues.mistakeIds
	practicedIds.value = queues.practicedIds
	secondStepCardsIds.value = queues.secondStepCardsIds
	currentCardId.value = id
	answeredCardId.value = null
	finishedSession.value = null
	isSecondShowing.value = true

	// The card comes back from the side it flew to
	isDragging.value = true
	dragX.value = direction * window.innerWidth * 1.2
	await nextTick()
	cardRef.value?.$el.getBoundingClientRect() // applies the start position before the transition
	isDragging.value = false
	dragX.value = 0
	isAnswering.value = false
}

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

const completeCard = async () => {
	const completed = { ...getCurrentCard.value }
	currentCardId.value = null

	const { cardInSecondStep } = setCardToSecondStep(completed)
	refreshCardsIds.value = refreshCardsIds.value.filter((card) => card.id !== completed.id)

	if (!cardInSecondStep && isPractice) {
		practicedIds.value.push(completed.id)
		secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== completed.id)
	} else if (!cardInSecondStep) {
		lastAnswer.value.statsRecord = statsStore.addLearned({ hasMistake: Boolean(completed.isForgotten) })
		secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== completed.id)
		await saveUntilDue(completed.id, getLearnedProgress(completed, { isForgotten: completed.isForgotten }), false)
	}
}
const setCardToSecondStep = (card) => {
	if (!cardIsExistInSecondStep(card.id)) {
		secondStepCardsIds.value.push({ ...card, firstWasTranslate: card.isTranslateShow })
		return { cardInSecondStep: true }
	}
	return { cardInSecondStep: false }
}
const refreshCard = () => {
	const current = getCurrentCard.value
	const refreshed = { ...current, isForgotten: true }
	currentCardId.value = null
	if (!mistakeIds.value.includes(current.id)) mistakeIds.value.push(current.id)

	if (!cardIsExistInRefreshCards(refreshed.id)) {
		// Only the first mistake of the session lowers the level
		if (!current.isForgotten && !isPractice) saveCard(refreshed.id, getForgottenProgress(current))

		secondStepCardsIds.value = secondStepCardsIds.value.filter((card) => card.id !== refreshed.id)
		delete refreshed.firstWasTranslate
		refreshCardsIds.value.push(refreshed)
	}
}
const checkTyped = () => {
	const card = getCurrentCard.value
	const result = checkAnswer(typedText.value, card.word)
	verdict.value = result === 'wrong' && isSynonym(typedText.value, card, cardsStore.getCards) ? 'synonym' : result
	cardRef.value.flip()
}
const cardClickHandler = (shownSide) => {
	if (shownSide === 'translate' && !isSecondShowing.value) speakStore.autoSpeak(getCurrentCard.value?.word)
	isSecondShowing.value ||= true
}
const cardDeleteHandler = (cardId) => {
	lastAnswer.value = null // it may hold the deleted card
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
.study {
	display: flex;
	flex-direction: column;
	width: 100%;
	max-width: 560px;
	height: 100%;
	min-height: 440px;
	isolation: isolate;
	margin: 0 auto;
	padding: 8px 16px calc(16px + env(safe-area-inset-bottom, 0px));
	// Cards fly out sideways
	overflow: hidden;

	&__header {
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 48px;
		margin-left: -8px;
	}

	&__progress {
		flex: 1;
		color: var(--c-learned-fill);
	}

	&__undo {
		margin-left: auto;
	}

	&__topic {
		flex: none;
		padding: 0 4px 8px;
		font-size: 14px;
		text-align: center;
	}

	&__counter {
		color: var(--c-muted);
		font-size: 15px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	&__deck {
		position: relative;
		flex: 1;
		min-height: 0;
		margin: 8px 0 22px;
	}

	&__card {
		position: absolute;
		inset: 0;
		transition: transform 0.22s ease-out;
		perspective: 1200px;

		&--dragging {
			transition: none;
		}
	}

	// Cards waiting below; they step forward while the top one is flying away
	&__layer {
		position: absolute;
		inset: 0;
		border: 1px solid var(--c-line);
		border-radius: 28px;
		background: var(--c-surface);
		transition: transform 0.22s ease-out;
	}

	&__layer--1 {
		z-index: 0;
		transform: translateY(calc(8px * (1 - var(--deck-lift)))) scaleX(calc(0.95 + 0.05 * var(--deck-lift)));
	}

	&__layer--2 {
		z-index: -1;
		transform: translateY(calc(16px - 8px * var(--deck-lift))) scaleX(calc(0.9 + 0.05 * var(--deck-lift)));
	}

	&__verdict {
		position: absolute;
		top: 54px;
		padding: 6px 16px;
		border-radius: 14px;
		color: var(--c-on-state);
		font-size: 20px;
		font-weight: 700;
		pointer-events: none;

		&--done {
			left: 20px;
			background: var(--c-learned);
			transform: rotate(-8deg);
		}

		&--again {
			right: 20px;
			background: var(--c-learn);
			transform: rotate(8deg);
		}
	}

	&__answers {
		flex: none;
		display: flex;
		gap: 10px;
		margin-top: 14px;
	}

	&__answer {
		flex: 1;

		&--again {
			background: var(--c-learn-soft);
			color: var(--c-learn);
		}

		&--done {
			background: var(--c-learned);
			color: var(--c-on-state);
		}

		// The other answer is suggested, but this one works too
		&--unlikely {
			background: var(--c-inset);
			color: var(--c-muted);
		}
	}

	&__result {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding-bottom: 48px;
		text-align: center;

		p {
			margin: 0;
		}

		// The list may be longer than the screen, the buttons stay in sight
		&--list {
			justify-content: flex-start;
			min-height: 0;
			padding-bottom: 0;
			overflow-y: auto;
			touch-action: pan-y;
		}
	}

	&__streak {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 14px 6px 10px;
		border-radius: 18px;
		background: var(--c-sun);
		color: var(--c-sun-ink);
		font-weight: 700;
	}

	&__result--list &__result-mark {
		width: 64px;
		height: 64px;
		margin: 6px 0 4px;
		border-radius: 20px;
		font-size: 36px;
	}

	&__result--list &__result-actions {
		position: sticky;
		bottom: 0;
		margin-top: auto;
		padding-top: 12px;
		background: var(--c-page);
	}

	&__result-mark {
		flex: none;
		display: grid;
		place-items: center;
		width: 104px;
		height: 104px;
		margin-bottom: 14px;
		border-radius: 32px;
		background: var(--c-sun);
		color: var(--c-sun-ink);
		font-size: 56px;
		transform: rotate(-6deg);
	}

	&__result-actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
		width: 100%;
		max-width: 320px;
		margin-top: 18px;
	}
}
</style>
