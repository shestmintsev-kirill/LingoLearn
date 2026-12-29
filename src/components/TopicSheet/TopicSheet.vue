<template>
	<q-dialog
		v-model="isOpen"
		position="bottom"
	>
		<q-card class="app-sheet">
			<h2 class="app-dialog__title q-mb-sm">Topic to learn</h2>
			<q-list class="topic-sheet__list">
				<q-item
					:key="option.value"
					v-for="option in options"
					v-close-popup
					clickable
					:active="option.value === topicsStore.studyTopic"
					:aria-current="option.value === topicsStore.studyTopic"
					active-class="topic-sheet__active"
					@click="topicsStore.studyTopic = option.value"
				>
					<q-item-section class="topic-sheet__name">{{ option.label }}</q-item-section>
					<q-item-section side>{{ option.due }} to learn</q-item-section>
				</q-item>
			</q-list>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useTopicsStore } from '@/stores/topics'
import { ALL_TOPICS } from '@/helpers/topics'

const topicsStore = useTopicsStore()

const isOpen = ref(false)

const options = computed(() =>
	[{ label: 'All topics', value: ALL_TOPICS }, ...topicsStore.names.map((name) => ({ label: name, value: name }))].map((option) => ({
		...option,
		due: topicsStore.getDueCards(option.value).length
	}))
)

const open = () => {
	isOpen.value = true
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
.topic-sheet {
	&__list {
		max-height: 52vh;
		margin: 0 -8px;
		overflow-y: auto;
		touch-action: pan-y;

		.q-item {
			min-height: 52px;
			padding: 8px 12px;
			border-radius: 14px;
		}
	}

	&__name {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	&__active {
		background: var(--c-inset);
		color: inherit;
	}
}
</style>
