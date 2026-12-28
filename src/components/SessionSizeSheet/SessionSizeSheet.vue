<template>
	<q-dialog
		v-model="isOpen"
		position="bottom"
	>
		<q-card class="app-sheet">
			<h2 class="app-dialog__title">Cards per session</h2>
			<p class="app-muted q-mb-md">{{ dueCount }} to learn now</p>
			<div class="size-sheet__grid">
				<button
					:key="option.value"
					v-for="option in options"
					v-close-popup
					type="button"
					class="size-sheet__option"
					:class="{ 'size-sheet__option--active': option.value === modelValue }"
					:aria-pressed="option.value === modelValue"
					@click="emit('update:modelValue', option.value)"
				>
					{{ option.isAll ? 'All' : option.value }}
				</button>
			</div>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { buildSessionSizeOptions } from '@/helpers/studySession'

const props = defineProps({
	modelValue: { type: [Number, String], required: true },
	dueCount: { type: Number, default: 0 }
})
const emit = defineEmits(['update:modelValue'])

const isOpen = ref(false)

const options = computed(() => {
	const sizes = buildSessionSizeOptions(props.dueCount)
	return [...sizes.filter(({ isAll }) => isAll), ...sizes.filter(({ isAll }) => !isAll)]
})

const open = () => {
	isOpen.value = true
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
.size-sheet__grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
	gap: 8px;
	max-height: 46vh;
	overflow-y: auto;
	touch-action: pan-y;
}

.size-sheet__option {
	min-height: 48px;
	border: 0;
	border-radius: 14px;
	background: var(--c-inset);
	color: var(--c-text);
	font-weight: 600;
	font-variant-numeric: tabular-nums;
	cursor: pointer;

	&--active {
		background: var(--q-primary);
		color: var(--c-on-state);
	}
}
</style>
