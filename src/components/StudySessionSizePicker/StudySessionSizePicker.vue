<template>
	<q-btn
		:disable="disable"
		flat
		no-caps
		color="grey-8"
		class="q-mb-sm text-body1"
		icon-right="expand_more"
		:label="summaryLabel"
		@click="pickerOpen = true"
	/>

	<q-dialog
		v-model="pickerOpen"
		position="bottom"
	>
		<q-card class="session-picker-card">
			<q-card-section class="q-pb-sm text-center">
				<div class="text-subtitle1 text-weight-medium">Cards this session</div>
			</q-card-section>

			<q-scroll-area
				class="session-picker-scroll"
				:thumb-style="thumbStyle"
			>
				<q-list padding>
					<q-item
						v-for="option in options"
						:key="option.value"
						clickable
						v-ripple
						:active="modelValue === option.value"
						active-class="bg-primary text-white"
						class="rounded-borders session-picker-item"
						v-close-popup
						@click="choose(option.value)"
					>
						<q-item-section class="text-center">
							<q-item-label class="text-weight-medium">{{ optionDisplay(option) }}</q-item-label>
						</q-item-section>
					</q-item>
				</q-list>
			</q-scroll-area>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { buildSessionSizeOptions } from '@/helpers/studySession'

const props = defineProps({
	modelValue: {
		type: [Number, String],
		required: true
	},
	dueCount: {
		type: Number,
		default: 0
	},
	disable: {
		type: Boolean,
		default: false
	}
})

const emit = defineEmits(['update:modelValue'])

const pickerOpen = ref(false)

const thumbStyle = {
	borderRadius: '4px',
	width: '4px'
}

const options = computed(() => buildSessionSizeOptions(props.dueCount))

const summaryLabel = computed(() => {
	if (props.modelValue === 'all') {
		return props.dueCount ? `All · ${props.dueCount}` : 'All'
	}
	return String(props.modelValue)
})

const optionDisplay = (option) => {
	if (option.isAll) return props.dueCount ? `All · ${props.dueCount}` : 'All'
	return String(option.value)
}

watch(
	() => props.dueCount,
	() => {
		if (props.modelValue === 'all') return
		const numericOptions = options.value.filter((option) => !option.isAll)
		const stillValid = numericOptions.some((option) => option.value === props.modelValue)
		if (!stillValid && numericOptions.length) {
			emit('update:modelValue', numericOptions.at(-1).value)
		}
	}
)

const choose = (value) => {
	emit('update:modelValue', value)
}
</script>

<style lang="scss" scoped>
.session-picker-card {
	width: 100%;
	max-width: 100%;
	border-radius: 16px 16px 0 0;
	padding-bottom: env(safe-area-inset-bottom, 8px);
}

.session-picker-scroll {
	height: min(50vh, 280px);
}

.session-picker-item {
	min-height: 48px;
	margin-bottom: 2px;
}
</style>