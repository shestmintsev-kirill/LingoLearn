<template>
	<q-dialog
		v-model="open"
		position="bottom"
	>
		<q-card class="filters-sheet-card">
			<div class="filters-sheet-handle-wrap">
				<div class="filters-sheet-handle" />
			</div>
			<q-card-section class="q-pt-none q-pb-xs row items-center justify-between">
				<div class="text-subtitle2 text-weight-medium">Filters</div>
				<q-btn
					v-if="hasActiveFilters"
					flat
					dense
					no-caps
					size="sm"
					color="grey-7"
					label="Reset"
					@click="resetFilters"
				/>
			</q-card-section>
			<q-card-section class="q-pt-none q-gutter-y-sm">
				<q-input
					:model-value="search"
					dense
					outlined
					bg-color="white"
					clearable
					placeholder="Search word or translation"
					@update:model-value="(value) => emit('update:search', value ?? '')"
				/>
				<q-select
					:model-value="cardState"
					dense
					outlined
					bg-color="white"
					:options="common.cardStates"
					label="State"
					@update:model-value="(value) => emit('update:cardState', value)"
				/>
				<q-btn-toggle
					:model-value="levelSortMode"
					spread
					no-caps
					unelevated
					toggle-color="primary"
					color="grey-3"
					text-color="grey-8"
					:options="levelSortOptions"
					@update:model-value="onLevelSortChange"
				/>
			</q-card-section>
			<q-card-actions
				align="center"
				class="q-pt-none q-pb-md"
			>
				<q-btn
					v-close-popup
					unelevated
					rounded
					no-caps
					color="primary"
					label="Apply"
					class="full-width"
				/>
			</q-card-actions>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import common from '@/common'

const props = defineProps({
	cardState: { type: Object, required: true },
	lvlSort: { type: [Boolean, String], default: false },
	search: { type: String, default: '' }
})

const emit = defineEmits(['update:cardState', 'update:lvlSort', 'update:search'])

const open = ref(false)

const levelSortOptions = [
	{ label: 'Default', value: 'none' },
	{ label: 'Level ↑', value: 'asc' },
	{ label: 'Level ↓', value: 'desc' }
]

const levelSortMode = computed(() => {
	if (props.lvlSort === true) return 'asc'
	if (props.lvlSort === 'high') return 'desc'
	return 'none'
})

const hasActiveFilters = computed(() => {
	return Boolean(props.cardState?.value) || Boolean(props.search?.length) || props.lvlSort !== false
})

const onLevelSortChange = (value) => {
	if (value === 'asc') emit('update:lvlSort', true)
	else if (value === 'desc') emit('update:lvlSort', 'high')
	else emit('update:lvlSort', false)
}

const resetFilters = () => {
	emit('update:cardState', common.cardStates[0])
	emit('update:lvlSort', false)
	emit('update:search', '')
}

const show = () => {
	open.value = true
}

defineExpose({ show })
</script>

<style lang="scss" scoped>
.filters-sheet-card {
	width: 100%;
	border-radius: 16px 16px 0 0;
	padding-bottom: env(safe-area-inset-bottom, 8px);
}

.filters-sheet-handle-wrap {
	display: flex;
	justify-content: center;
	padding: 8px 0 2px;
}

.filters-sheet-handle {
	width: 36px;
	height: 4px;
	border-radius: 2px;
	background: rgba(0, 0, 0, 0.2);
}
</style>