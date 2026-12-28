<template>
	<q-btn
		flat
		class="speak-btn"
		:class="[`speak-btn--${size}`, { 'speak-btn--active': isActive }]"
		:aria-label="isActive ? 'Stop' : 'Listen'"
		@click.stop="speakStore.speak(text)"
	>
		<q-icon
			:name="isActive ? iconStop : iconSpeak"
			:size="iconSizes[size]"
		/>
	</q-btn>
</template>

<script setup>
import { computed } from 'vue'
import { useSpeakStore } from '@/stores/speak'
import { iconSpeak, iconStop } from '@/common/icons'

const iconSizes = { sm: '20px', md: '22px', lg: '30px' }

const props = defineProps({
	text: { type: String, default: '' },
	size: { type: String, default: 'md' }
})

const speakStore = useSpeakStore()
const isActive = computed(() => speakStore.isSpeaking && speakStore.speakingText === props.text)
</script>

<style lang="scss" scoped>
.speak-btn {
	flex: none;
	padding: 0;
	border-radius: 50%;
	background: var(--c-inset);
	color: var(--q-primary);

	&--sm {
		width: 36px;
		height: 36px;
		min-height: 36px;
		background: none;
	}

	&--md {
		width: 44px;
		height: 44px;
		min-height: 44px;
	}

	&--lg {
		width: 64px;
		height: 64px;
		min-height: 64px;
	}

	&--active {
		background: var(--c-learn-soft);
		color: var(--c-learn);
	}
}
</style>
