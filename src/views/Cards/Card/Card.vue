<template>
	<div
		ref="surfaceRef"
		class="study-flashcard"
		@click="flip"
	>
		<div class="study-flashcard__meta">
			<span>{{ currentStateOfCard === 'word' ? languageLabel : 'Translation' }}</span>
			<span>Level {{ card.level }}</span>
		</div>
		<div
			ref="bodyRef"
			class="study-flashcard__body"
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
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import SpeakButton from '@/components/SpeakButton/SpeakButton.vue'
import { getLanguageLabel } from '@/common/languages'
import { iconVisible } from '@/common/icons'

const emits = defineEmits(['clickHandler'])
const props = defineProps({
	card: { type: Object, default: () => ({}) },
	isSecondShowing: { type: Boolean, default: false },
	cardIsExistInSecondStep: { type: Function, default: () => false }
})

const speakStore = useSpeakStore()
const profilesStore = useProfilesStore()

const visibleState = ref(true)
const bodyRef = ref(null)
const surfaceRef = ref(null)

const languageLabel = computed(() => getLanguageLabel(profilesStore.activeProfile?.lang))

const isBlurCard = computed(() => {
	if (!speakStore.withShuffle) return false
	return currentStateOfCard.value === 'word' && props.card?.level > 4 && visibleState.value && !props.isSecondShowing
})
const currentStateOfCard = computed(() => {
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

onMounted(() => {
	nextTick(() => {
		if (currentStateOfCard.value === 'word') speakStore.speak(props.card.word)
	})
})

const toVisible = () => {
	visibleState.value = false
}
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
