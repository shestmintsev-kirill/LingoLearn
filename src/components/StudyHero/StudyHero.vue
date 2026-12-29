<template>
	<section class="hero">
		<div class="hero__top">
			<div class="hero__text">
				<template v-if="dueCount">
					<div class="hero__count">{{ dueCount }}</div>
					<div class="hero__label">{{ dueCount === 1 ? 'card' : 'cards' }} to learn</div>
				</template>
				<template v-else>
					<div class="hero__headline">{{ hasCards ? 'All caught up' : 'No cards yet' }}</div>
					<div class="hero__label">{{ emptyHint }}</div>
				</template>
			</div>
			<div
				class="hero__deck"
				aria-hidden="true"
			>
				<span />
				<span />
				<span>{{ langCode }}</span>
			</div>
		</div>

		<div
			v-if="dueCount || topicsStore.topics.length"
			class="hero__options"
		>
			<button
				v-if="topicsStore.topics.length"
				type="button"
				class="hero__option hero__option--wide"
				@click="topicSheetRef.open()"
			>
				<span class="hero__option-name">Topic</span>
				<span class="hero__option-value">
					<span class="ellipsis">{{ topicsStore.studyTopic || 'All topics' }}</span>
					<q-icon
						:name="iconExpandMore"
						size="20px"
					/>
				</span>
			</button>
			<template v-if="dueCount">
				<button
					type="button"
					class="hero__option"
					@click="sizeSheetRef.open()"
				>
					<span class="hero__option-name">Session</span>
					<span class="hero__option-value">
						{{ sizeLabel }}
						<q-icon
							:name="iconExpandMore"
							size="20px"
						/>
					</span>
				</button>
				<button
					type="button"
					class="hero__option"
					@click="modeSheetRef.open()"
				>
					<span class="hero__option-name">How to study</span>
					<span class="hero__option-value">
						{{ getStudyModeLabel(settingsStore.studyMode) }}
						<q-icon
							:name="iconExpandMore"
							size="20px"
						/>
					</span>
				</button>
			</template>
		</div>
		<q-btn
			v-if="isSameTopic || dueCount"
			unelevated
			class="hero__start btn-large"
			:label="isSameTopic ? continueLabel : 'Start'"
			@click="isSameTopic ? emit('continue') : emit('start')"
		/>
		<q-btn
			v-else-if="otherCount"
			unelevated
			class="hero__start btn-large"
			:label="`All topics: ${otherCount} to learn`"
			@click="topicsStore.studyTopic = ALL_TOPICS"
		/>
		<q-btn
			v-if="isSameTopic && dueCount"
			flat
			class="hero__secondary"
			:label="`New session: ${sizeLabel.toLowerCase()}`"
			@click="emit('start')"
		/>
		<q-btn
			v-if="session && !isSameTopic"
			flat
			class="hero__secondary"
			:label="`${session.topic || 'All topics'}: ${continueLabel.toLowerCase()}`"
			@click="emit('continue')"
		/>
		<div
			v-if="!dueCount && !session && !otherCount"
			class="hero__empty-actions"
		>
			<q-btn
				unelevated
				class="hero__start btn-large"
				label="Add card"
				@click="addCard()"
			/>
			<q-btn
				flat
				class="hero__import btn-large"
				label="Import"
				@click="importCards()"
			/>
		</div>

		<SessionSizeSheet
			ref="sizeSheetRef"
			:model-value="modelValue"
			:due-count="dueCount"
			@update:model-value="(value) => emit('update:modelValue', value)"
		/>
		<TopicSheet ref="topicSheetRef" />
		<StudyModeSheet ref="modeSheetRef" />
	</section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useCardDialogs } from '@/composables/useCardDialogs'
import { countCards } from '@/helpers/text'
import { useCardsStore } from '@/stores/cards'
import { useProfilesStore } from '@/stores/profiles'
import { useSettingsStore } from '@/stores/settings'
import { useTopicsStore } from '@/stores/topics'
import { formatTimeLeft, getTimeUntilDue } from '@/helpers/cardSchedule'
import { getStudyModeLabel } from '@/common/studyModes'
import { iconExpandMore } from '@/common/icons'
import SessionSizeSheet from '@/components/SessionSizeSheet/SessionSizeSheet.vue'
import StudyModeSheet from '@/components/StudyModeSheet/StudyModeSheet.vue'
import TopicSheet from '@/components/TopicSheet/TopicSheet.vue'
import { ALL_TOPICS, filterCardsByTopic } from '@/helpers/topics'

const props = defineProps({
	modelValue: { type: [Number, String], required: true },
	/** Progress of the unfinished session: { done, total, topic }, or null */
	session: { type: [Object, null], default: null }
})
const emit = defineEmits(['update:modelValue', 'start', 'continue'])

const { addCard, importCards } = useCardDialogs()
const cardsStore = useCardsStore()
const profilesStore = useProfilesStore()
const settingsStore = useSettingsStore()
const topicsStore = useTopicsStore()

const sizeSheetRef = ref(null)
const topicSheetRef = ref(null)
const modeSheetRef = ref(null)

const dueCount = computed(() => topicsStore.getDueCards(topicsStore.studyTopic).length)
/** With nothing due in the topic: how many cards wait outside of it */
const otherCount = computed(() => (dueCount.value ? 0 : cardsStore.getToLearnCards.length))
const isSameTopic = computed(() => Boolean(props.session) && props.session.topic === topicsStore.studyTopic)
const hasCards = computed(() => cardsStore.getCards.length > 0)
const langCode = computed(() => profilesStore.activeProfile?.lang.toUpperCase())
const sizeLabel = computed(() => {
	if (props.modelValue === 'all') return 'All cards'
	return countCards(props.modelValue)
})

const continueLabel = computed(() => {
	const { done, total } = props.session
	return total ? `Continue: ${done} of ${total} done` : 'Continue'
})

const emptyHint = computed(() => {
	if (!hasCards.value) return 'Add a word you want to remember'
	const cards = filterCardsByTopic(cardsStore.getCards, topicsStore.studyTopic)
	const nearest = Math.min(...cards.map((card) => getTimeUntilDue(card, cardsStore.now)))
	return `Next card in ${formatTimeLeft(nearest)}`
})
</script>

<style lang="scss" scoped>
.hero {
	padding: 24px 20px 20px;
	border-radius: 28px;
	background: var(--c-hero);
	color: var(--c-hero-text);

	&__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		min-height: 112px;
	}

	&__text {
		min-width: 0;
	}

	&__count {
		font-size: 72px;
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.04em;
	}

	&__headline {
		font-size: 28px;
		font-weight: 700;
		line-height: 1.15;
		letter-spacing: -0.02em;
	}

	&__label {
		margin-top: 6px;
		color: var(--c-hero-muted);
	}

	// A fanned deck with the language of the profile on the top card
	&__deck {
		position: relative;
		flex: none;
		width: 104px;
		height: 108px;
		margin-right: 8px;

		span {
			position: absolute;
			inset: 6px 14px;
			display: grid;
			place-items: center;
			border-radius: 16px;
			background: var(--c-hero-soft);
			transform-origin: 50% 110%;
		}

		span:nth-child(1) {
			transform: rotate(-16deg);
		}

		span:nth-child(2) {
			background: #ffffff;
			transform: rotate(-3deg);
		}

		span:nth-child(3) {
			background: var(--c-sun);
			color: var(--c-sun-ink);
			font-size: 26px;
			font-weight: 700;
			transform: rotate(10deg);
		}
	}

	&__options {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin: 20px 0 12px;
	}

	&__option {
		padding: 10px 14px;
		border: 0;
		border-radius: 16px;
		background: var(--c-hero-soft);
		color: inherit;
		text-align: left;
		cursor: pointer;

		&--wide {
			grid-column: 1 / -1;
			min-width: 0;
		}

		&:focus-visible {
			outline: 3px solid var(--c-sun);
		}
	}

	&__option-name {
		display: block;
		color: var(--c-hero-muted);
		font-size: 13px;
	}

	&__option-value {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-weight: 600;
	}

	&__start {
		width: 100%;
		background: var(--c-sun);
		color: var(--c-sun-ink);
	}

	&__secondary {
		width: 100%;
		min-height: 44px;
		margin-top: 6px;
		color: var(--c-hero-text);
	}

	&__empty-actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 20px;
	}

	&__import {
		background: var(--c-hero-soft);
	}
}
</style>
