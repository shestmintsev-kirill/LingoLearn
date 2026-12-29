<template>
	<div
		ref="surfaceRef"
		class="study-flashcard"
		@click="tapHandler"
	>
		<div class="study-flashcard__meta">
			<span>{{ currentStateOfCard === 'word' ? languageLabel : 'Translation' }}</span>
			<span>Level {{ card.level }}</span>
		</div>
		<div
			ref="bodyRef"
			class="study-flashcard__body"
			:class="{ 'study-flashcard__body--typing': isTyping }"
		>
			<div class="study-flashcard__content">
				<div
					class="study-flashcard__main"
					:class="`study-flashcard__main--${textSize}`"
				>
					<q-btn
						v-if="isBlurCard"
						flat
						class="study-flashcard__reveal icon-btn icon-btn--tinted"
						:icon="iconVisible"
						aria-label="Show the word"
						@click.stop="toVisible"
					/>
					<span :class="{ blur: isBlurCard }">{{ card[currentStateOfCard] }}</span>
				</div>
				<TypeAnswer
					ref="typeAnswerRef"
					:key="card.id"
					v-if="isTyping"
					v-model="typedText"
					:lang="profilesStore.activeProfile?.lang"
					@click.stop
					@check="emits('check')"
				/>
				<div
					v-if="verdict && isSecondShowing"
					class="study-flashcard__verdict"
					:class="`study-flashcard__verdict--${verdict}`"
					role="status"
				>
					<strong>{{ verdictTitles[verdict] }}</strong>
					<span v-if="verdict !== 'right'">You typed: {{ typedText }}</span>
				</div>
				<SpeakButton
					v-if="!!card.word && currentStateOfCard === 'word'"
					:text="card.word"
					size="lg"
				/>
				<div
					v-if="speakStore.showExamples && !!card.example && currentStateOfCard === 'word'"
					class="study-flashcard__example"
				>
					<span :class="{ blur: isBlurCard }">{{ card.example }}</span>
					<SpeakButton
						:text="card.example"
						size="sm"
					/>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup>
import { useSpeakStore } from '@/stores/speak'
import { useProfilesStore } from '@/stores/profiles'
import { computed, ref, watch } from 'vue'
import SpeakButton from '@/components/SpeakButton/SpeakButton.vue'
import TypeAnswer from '../TypeAnswer/TypeAnswer.vue'
import { getLanguageLabel } from '@/common/languages'
import { iconVisible } from '@/common/icons'

const verdictTitles = {
	right: 'Correct',
	close: 'Almost',
	synonym: 'Also fits, but this card has another word',
	wrong: 'Not quite'
}

const emits = defineEmits(['clickHandler', 'check'])
const props = defineProps({
	card: { type: Object, default: () => ({}) },
	isSecondShowing: { type: Boolean, default: false },
	cardIsExistInSecondStep: { type: Function, default: () => false },
	/** Of the typed word: 'right' | 'close' | 'synonym' | 'wrong', null if nothing was typed */
	verdict: { type: [String, null], default: null }
})
const typedText = defineModel('typedText', { type: String, default: '' })

const speakStore = useSpeakStore()
const profilesStore = useProfilesStore()

const visibleState = ref(true)
const bodyRef = ref(null)
const surfaceRef = ref(null)
const typeAnswerRef = ref(null)

const languageLabel = computed(() => getLanguageLabel(profilesStore.activeProfile?.lang))

const isBlurCard = computed(() => {
	if (speakStore.studyMode !== 'mixed') return false
	return currentStateOfCard.value === 'word' && props.card?.level > 4 && visibleState.value && !props.isSecondShowing
})
const isTyping = computed(() => speakStore.studyMode === 'typing' && !props.isSecondShowing)
const currentStateOfCard = computed(() => {
	if (speakStore.studyMode === 'typing') return props.isSecondShowing ? 'word' : 'translate'
	if (!speakStore.withShuffle) return props.isSecondShowing ? 'translate' : 'word'
	if (!props.isSecondShowing && !props.cardIsExistInSecondStep(props.card.id)) return props.card.isTranslateShow ? 'translate' : 'word'
	if (!props.isSecondShowing && props.cardIsExistInSecondStep(props.card.id)) return props.card.firstWasTranslate ? 'word' : 'translate'
	if (props.isSecondShowing && !props.cardIsExistInSecondStep(props.card.id)) return props.card.isTranslateShow ? 'word' : 'translate'
	if (props.isSecondShowing && props.cardIsExistInSecondStep(props.card.id)) return props.card.firstWasTranslate ? 'translate' : 'word'
	return console.warn("Card's state not found")
})

const textSize = computed(() => {
	const { length } = props.card[currentStateOfCard.value] ?? ''
	if (length <= 24) return 'lg'
	return length <= 80 ? 'md' : 'sm'
})

// The same element is reused for every card and side
watch(
	() => [props.card?.id, currentStateOfCard.value],
	([id], [prevId]) => {
		bodyRef.value?.scrollTo(0, 0)
		// Not when the side changes back for the next card
		if (id === prevId && props.isSecondShowing) playTurn()
	},
	{ flush: 'post' }
)

const playTurn = () => {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
	surfaceRef.value?.animate?.([{ transform: 'rotateY(-85deg)' }, { transform: 'rotateY(0)' }], {
		duration: 260,
		easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
	})
}

// A new card that starts with its word. The other side is read when it is opened, see Cards.vue
watch(
	() => !props.isSecondShowing && currentStateOfCard.value === 'word' && props.card.id,
	(id) => id && speakStore.autoSpeak(props.card.word),
	{ immediate: true, flush: 'post' }
)

const toVisible = () => {
	visibleState.value = false
}
/** A tap must not give the answer away while the word is being typed */
const tapHandler = () => (isTyping.value ? typeAnswerRef.value.focus() : flip())
const flip = () => {
	visibleState.value = true
	emits('clickHandler', currentStateOfCard.value)
}

defineExpose({ flip })
</script>
<style lang="scss" scoped>
.study-flashcard {
	display: flex;
	flex-direction: column;
	height: 100%;
	border: 1px solid var(--c-line);
	border-radius: 28px;
	background: var(--c-surface);
	box-shadow: var(--shadow-card);
	overflow: hidden;
	cursor: pointer;
	user-select: none;

	&__meta {
		flex: none;
		display: flex;
		justify-content: space-between;
		padding: 18px 22px 0;
		color: var(--c-muted);
		font-size: 14px;
		font-weight: 500;
	}

	&__body {
		flex: 1;
		min-height: 0;
		display: flex;
		padding: 16px 22px 24px;
		overflow-y: auto;
		overscroll-behavior-y: contain;
		touch-action: pan-y;
	}

	// At the top, so the keyboard of a phone does not cover the input
	&__body--typing &__content {
		margin-top: 0;
	}

	// Auto margins center short text and keep the start of long text reachable
	&__content {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 20px;
		width: 100%;
		margin: auto;
		text-align: center;
		overflow-wrap: anywhere;
	}

	&__main {
		position: relative;
		max-width: 100%;
		font-weight: 700;
		letter-spacing: -0.015em;

		&--lg {
			font-size: 36px;
			line-height: 1.15;
		}

		&--md {
			font-size: 26px;
			line-height: 1.25;
		}

		&--sm {
			font-size: 20px;
			font-weight: 600;
			line-height: 1.4;
			letter-spacing: 0;
		}
	}

	&__verdict {
		display: flex;
		flex-direction: column;
		gap: 2px;
		max-width: 100%;
		padding: 10px 18px;
		border-radius: 14px;
		background: var(--c-known-soft);
		color: var(--c-known);

		&--right {
			background: var(--c-learned-soft);
			color: var(--c-learned);
		}

		&--wrong {
			background: var(--c-learn-soft);
			color: var(--c-learn);
		}
	}

	&__reveal {
		position: absolute;
		top: 50%;
		left: 50%;
		z-index: 1;
		transform: translate(-50%, -50%);
	}

	&__example {
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: 100%;
		padding-top: 18px;
		border-top: 1px solid var(--c-line);
		font-size: 17px;
		line-height: 1.4;
	}
}
</style>
