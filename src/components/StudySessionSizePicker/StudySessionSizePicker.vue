<template>
	<q-btn
		v-if="!embedded"
		:disable="disable"
		flat
		no-caps
		color="grey-8"
		class="q-mb-sm text-body1"
		icon-right="expand_more"
		:label="summaryLabel"
		@click="open"
	/>

	<q-dialog
		v-model="pickerOpen"
		position="bottom"
	>
		<q-card class="session-picker-card">
			<div class="session-picker-handle-wrap">
				<div class="session-picker-handle" />
			</div>
			<q-card-section class="q-pt-none q-pb-sm text-center">
				<div class="text-subtitle1 text-weight-medium">Session size</div>
				<div
					v-if="dueCount"
					class="text-caption text-grey-7 q-mt-xs"
				>
					{{ dueCount }} due
				</div>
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
						:class="[
							'rounded-borders session-picker-item',
							modelValue === option.value ? 'session-picker-item--active' : ''
						]"
						v-close-popup
						@click="choose(option.value)"
					>
						<q-item-section class="text-center">
							<q-item-label
								class="text-weight-medium"
								:class="modelValue === option.value ? 'text-primary' : ''"
							>
								{{ optionDisplay(option) }}
							</q-item-label>
						</q-item-section>
						<q-item-section
							v-if="modelValue === option.value"
							side
						>
							<q-icon
								name="check"
								color="primary"
								size="sm"
							/>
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
	},
	embedded: {
		type: Boolean,
		default: true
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
	return `${props.modelValue} cards`
})

const optionDisplay = (option) => {
	if (option.isAll) return 'All'
	if (option.label) return option.label
	return String(option.value)
}

const open = () => {
	if (props.disable) return
	pickerOpen.value = true
}

defineExpose({ open, summaryLabel })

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
	padding-bottom: env(safe-area-inset-bottom, 12px);
}

.session-picker-handle-wrap {
	display: flex;
	justify-content: center;
	padding: 10px 0 4px;
}

.session-picker-handle {
	width: 36px;
	height: 4px;
	border-radius: 2px;
	background: rgba(0, 0, 0, 0.2);
}

.session-picker-scroll {
	height: min(50vh, 280px);
}

.session-picker-item {
	min-height: 48px;
	margin-bottom: 2px;
}

.session-picker-item--active {
	background: rgba(2, 123, 227, 0.08);
}
</style>