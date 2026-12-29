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
			<template v-if="isStudying">
				<q-linear-progress
					:value="progress.value"
					rounded
					size="12px"
					class="study__progress"
				/>
				<span class="study__counter">{{ progress.label }}</span>
			</template>
			<q-btn
				v-if="lastAnswer || isStudying"
				flat
				class="icon-btn study__undo"
				:icon="iconUndo"
				aria-label="Undo last answer"
				:disable="!lastAnswer || isAnswering"
				@click="takeBack"
			/>
		</header>
		<div
			v-if="(isPractice || topic) && isStudying"
			class="study__topic app-muted ellipsis"
		>
			{{ isPractice ? 'Practice: levels stay the same' : `Topic: ${topic}` }}
		</div>

		<SessionResult
			v-if="finishedTotal"
			:total="finishedTotal"
			:moreCount="moreCount"
			:mistakes="mistakes"
			:topic="topic"
			:isPractice="isPractice"
			@more="startMore"
			@close="close"
		/>

		<section
			v-else-if="!currentCard"
			class="study__empty"
		>
			<h1 class="app-title">Nothing to learn now</h1>
			<q-btn
				unelevated
				color="primary"
				class="study__back btn-large"
				label="Back to start"
				@click="tabsStore.setTab('Home')"
			/>
		</section>

		<template v-else>
			<div
				class="study__deck"
				:style="{ '--deck-lift': isAnswering ? 1 : 0 }"
			>
				<div
					:key="layer"
					v-for="layer in Math.min(queue.length - 1, 2)"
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
						:card="currentCard"
						:isInSecondStep="isInSecondStep(currentCard.id)"
						:isSecondShowing="isAnswerOpen"
						@clickHandler="openAnswer"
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
				:card="currentCard"
				:disable="isAnswering"
			/>

			<div class="study__answers">
				<q-btn
					v-if="!isAnswerOpen"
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
						@click="giveAnswer(-1)"
					/>
					<q-btn
						unelevated
						class="study__answer study__answer--done btn-large"
						:class="{ 'study__answer--unlikely': verdict === 'wrong' }"
						:icon="iconCheck"
						label="Got it"
						:disable="isAnswering"
						@click="giveAnswer(1)"
					/>
				</template>
			</div>
		</template>
	</div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useEventListener } from '@vueuse/core'
import { useSettingsStore } from '@/stores/settings'
import { useSpeakStore } from '@/stores/speak'
import { useTabsStore } from '@/stores/tabs'
import { useCardsStore } from '@/stores/cards'
import Card from './Card/Card.vue'
import CardBtns from './CardBtns/CardBtns.vue'
import SessionResult from './SessionResult/SessionResult.vue'
import { useStudySession } from './useStudySession'
import { holdKeyboard } from '@/helpers/keyboard'
import { checkAnswer, isSynonym } from '@/helpers/typedAnswer'
import { iconCheck, iconClose, iconRetry, iconUndo } from '@/common/icons'

const SWIPE_THRESHOLD_PX = 90
const FLY_OUT_MS = 220

const settingsStore = useSettingsStore()
const speakStore = useSpeakStore()
const tabsStore = useTabsStore()
const cardsStore = useCardsStore()

const {
	isPractice,
	topic,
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
} = useStudySession()

const cardRef = ref(null)
const typedText = ref('')
/** What the app thinks of the typed word. Only a hint: the answer is still given by the user */
const verdict = ref(null)
const dragX = ref(0)
const isDragging = ref(false)
const isAnswering = ref(false)

const isStudying = computed(() => progress.value.total > 0 && !finishedTotal.value)
const isTyping = computed(() => settingsStore.studyMode === 'typing')

watch([isAnswerOpen, () => currentCard.value?.id], ([isOpen]) => {
	if (isOpen) return
	typedText.value = ''
	verdict.value = null
})

const close = () => tabsStore.setTab(isPractice ? 'Library' : 'Home')

// The last card is deleted. While the cards are being loaded again the list is empty too
watch(
	() => cardsStore.isLoaded && !cardsStore.getCards.length,
	(isEmpty) => isEmpty && tabsStore.setTab('Home')
)

const startMore = () => {
	if (isTyping.value) holdKeyboard()
	startNext()
}

const openAnswer = (shownSide) => {
	if (isAnswerOpen.value) return
	if (shownSide === 'translate') speakStore.autoSpeak(currentCard.value.word)
	isAnswerOpen.value = true
}

const checkTyped = () => {
	const card = currentCard.value
	const result = checkAnswer(typedText.value, card.word)
	verdict.value = result === 'wrong' && isSynonym(typedText.value, card, cardsStore.getCards) ? 'synonym' : result
	cardRef.value.flip()
}

const getFlownX = (direction) => direction * window.innerWidth * 1.2

/** 1 — got it, -1 — again. The next card is put in place while this one is off the screen */
const giveAnswer = async (direction) => {
	if (!isAnswerOpen.value || isAnswering.value) return
	isAnswering.value = true
	if (isTyping.value && queue.value.length > 1) holdKeyboard()
	dragX.value = getFlownX(direction)
	await new Promise((resolve) => setTimeout(resolve, FLY_OUT_MS))
	await answer(direction > 0)
	// Return without a transition
	isDragging.value = true
	dragX.value = 0
	await nextTick()
	requestAnimationFrame(() => {
		isDragging.value = false
		isAnswering.value = false
	})
}

const takeBack = async () => {
	if (!lastAnswer.value || isAnswering.value) return
	isAnswering.value = true
	const { isRight } = lastAnswer.value
	await undo()
	// The card comes back from the side it flew to
	isDragging.value = true
	dragX.value = getFlownX(isRight ? 1 : -1)
	await nextTick()
	cardRef.value?.$el.getBoundingClientRect() // applies the start position before the transition
	isDragging.value = false
	dragX.value = 0
	isAnswering.value = false
}

const getVerdictOpacity = (direction) => Math.min(1, Math.max(0, (dragX.value * direction) / SWIPE_THRESHOLD_PX))

const panHandler = ({ offset, isFinal }) => {
	if (!isAnswerOpen.value || isAnswering.value) return
	isDragging.value = !isFinal
	if (!isFinal) {
		dragX.value = offset.x
		return
	}
	if (Math.abs(offset.x) < SWIPE_THRESHOLD_PX) dragX.value = 0
	else giveAnswer(Math.sign(offset.x))
}

useEventListener(window, 'keydown', (event) => {
	if (document.querySelector('.q-dialog') || event.target.closest?.('input')) return
	if (event.code === 'KeyZ' && (event.metaKey || event.ctrlKey)) takeBack()
	if (!currentCard.value || finishedTotal.value) return
	if (event.key === ' ' && !event.target.closest?.('button')) {
		event.preventDefault()
		if (!isAnswerOpen.value) cardRef.value.flip()
	}
	if (event.key === 'ArrowRight') giveAnswer(1)
	if (event.key === 'ArrowLeft') giveAnswer(-1)
})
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

	&__empty {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 28px;
		padding-bottom: 48px;
		text-align: center;
	}

	&__back {
		width: 100%;
		max-width: 320px;
	}
}
</style>
