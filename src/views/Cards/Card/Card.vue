<template>
	<q-card
		flat
		square
		class="study-flashcard bg-grey-1"
		@click="cardClickHandler"
	>
		<div class="study-flashcard__body">
			<div class="study-flashcard__content">
				<div class="row items-center no-wrap justify-center">
					<q-btn
						v-show="!!card?.word && currentStateOfCard === 'word'"
						class="speakBtn"
						flat
						round
						@click.stop="speakStore.speak(card.word)"
					>
						<q-icon
							:name="speakStore.isSpeaking && speakStore.speakingText === card.word ? 'stop_circle' : 'play_arrow'"
							:color="speakStore.isSpeaking && speakStore.speakingText === card.word ? 'red' : 'green'"
							size="32px"
						/>
					</q-btn>
					<div class="text-h6 relative-position text-center">
						<q-icon
							v-if="isBlurCard"
							class="absolute-center z-top"
							name="visibility"
							color="grey-7"
							size="32px"
							@click.stop="toVisible"
						/>
						<span :class="{ blur: isBlurCard }">
							{{ card[currentStateOfCard] }}
						</span>
					</div>
				</div>
				<div
					v-if="!!card?.example && currentStateOfCard === 'word'"
					class="row q-mt-md items-center no-wrap justify-center"
				>
					<q-btn
						flat
						round
						@click.stop="speakStore.speak(card.example)"
					>
						<q-icon
							:name="speakStore.isSpeaking && speakStore.speakingText === card.example ? 'stop_circle' : 'play_arrow'"
							:color="speakStore.isSpeaking && speakStore.speakingText === card.example ? 'red' : 'green'"
							size="24px"
						/>
					</q-btn>
					<div
						class="text-subtitle2 text-center"
						:class="{ blur: isBlurCard }"
					>
						{{ card.example }}
					</div>
				</div>
			</div>
		</div>
	</q-card>
</template>
<script setup>
import { useSpeakStore } from '@/stores/speak'
import { computed, nextTick, onMounted, ref } from 'vue'

const emits = defineEmits(['clickHandler'])
const props = defineProps({
	card: { type: Object, default: () => ({}) },
	isSecondShowing: { type: Boolean, default: false },
	cardIsExistInSecondStep: { type: Function, default: () => false }
})

const speakStore = useSpeakStore()

const visibleState = ref(true)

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

onMounted(() => {
	nextTick(() => {
		if (currentStateOfCard.value === 'word') speakStore.speak(props.card.word)
	})
})

const toVisible = () => {
	visibleState.value = false
}
const cardClickHandler = () => {
	visibleState.value = true
	emits('clickHandler', currentStateOfCard)
}
</script>
<style lang="scss" scoped>
.study-flashcard {
	width: 100%;
	height: 100%;
	min-height: 100%;
	display: grid;
	place-items: center;
	box-shadow: none;
	background: $grey-1 !important;
}

.study-flashcard__body {
	width: 100%;
	height: 100%;
	display: grid;
	place-items: center;
	padding: 24px 16px;
	box-sizing: border-box;
}

.study-flashcard__content {
	width: 100%;
	max-width: 100%;
}
</style>