<template>
	<q-card
		bordered
		class="study-start-card bg-grey-1 shadow-2"
	>
		<q-card-section class="q-pb-sm">
			<q-btn
				class="full-width q-pa-sm"
				color="primary"
				rounded
				unelevated
				no-caps
				:disable="!dueCount"
				label="Start"
				@click="emit('start')"
			/>
		</q-card-section>
		<q-separator inset />
		<q-card-section class="q-pt-sm q-pb-md">
			<StudySessionSizePicker
				ref="pickerRef"
				v-model="sessionSize"
				:due-count="dueCount"
				:disable="!dueCount"
				embedded
			/>
			<div
				class="row items-center no-wrap session-size-row"
				:class="{ 'session-size-row--disabled': !dueCount }"
				role="button"
				tabindex="0"
				@click="onSizeRowClick"
				@keydown.enter.prevent="onSizeRowClick"
				@keydown.space.prevent="onSizeRowClick"
			>
				<q-icon
					name="format_list_numbered"
					size="sm"
					color="grey-7"
					class="q-mr-sm"
				/>
				<span class="col text-body2 text-grey-8">{{ sizeRowLabel }}</span>
				<q-icon
					name="expand_more"
					size="sm"
					color="grey-6"
				/>
			</div>
			<q-separator inset class="q-mb-sm" />
			<q-toggle
				v-model="speakStore.withShuffle"
				dense
				color="primary"
				label="Shuffle sides"
				class="q-px-xs"
			/>
		</q-card-section>
	</q-card>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useSpeakStore } from '@/stores/speak'
import StudySessionSizePicker from '@/components/StudySessionSizePicker/StudySessionSizePicker.vue'

const speakStore = useSpeakStore()

const props = defineProps({
	modelValue: {
		type: [Number, String],
		required: true
	},
	dueCount: {
		type: Number,
		default: 0
	}
})

const emit = defineEmits(['update:modelValue', 'start'])

const pickerRef = ref(null)

const sessionSize = computed({
	get: () => props.modelValue,
	set: (value) => emit('update:modelValue', value)
})

const sizeRowLabel = computed(() => {
	if (sessionSize.value === 'all') {
		return props.dueCount ? `All · ${props.dueCount}` : 'All'
	}
	return `${sessionSize.value} cards`
})

const onSizeRowClick = () => {
	if (!props.dueCount) return
	pickerRef.value?.open?.()
}
</script>

<style lang="scss" scoped>
.study-start-card {
	width: 100%;
	max-width: 280px;
	border-radius: 12px;
}

.session-size-row {
	cursor: pointer;
	padding: 4px 2px;
	border-radius: 8px;
	transition: background-color 0.15s ease;

	&:not(.session-size-row--disabled):active {
		background: rgba(0, 0, 0, 0.04);
	}

	&--disabled {
		cursor: default;
		opacity: 0.5;
	}
}
</style>