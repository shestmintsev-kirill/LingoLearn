<template>
	<q-dialog
		v-model="isOpen"
		position="bottom"
	>
		<q-card class="app-sheet">
			<h2 class="app-dialog__title q-mb-sm">How to study</h2>
			<q-list class="mode-sheet">
				<q-item
					:key="mode.value"
					v-for="mode in studyModes"
					v-close-popup
					clickable
					:active="mode.value === settingsStore.studyMode"
					:aria-current="mode.value === settingsStore.studyMode"
					active-class="mode-sheet__active"
					@click="settingsStore.studyMode = mode.value"
				>
					<q-item-section>
						<q-item-label class="mode-sheet__label">{{ mode.label }}</q-item-label>
						<q-item-label class="app-muted">{{ mode.hint }}</q-item-label>
					</q-item-section>
					<q-item-section
						v-if="mode.value === settingsStore.studyMode"
						side
					>
						<q-icon
							:name="iconCheck"
							color="primary"
						/>
					</q-item-section>
				</q-item>
			</q-list>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { ref } from 'vue'
import { iconCheck } from '@/common/icons'
import { studyModes } from '@/common/studyModes'
import { useSettingsStore } from '@/stores/settings'

const settingsStore = useSettingsStore()

const isOpen = ref(false)

const open = () => {
	isOpen.value = true
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
.mode-sheet {
	margin: 0 -8px;

	.q-item {
		min-height: 64px;
		padding: 8px 12px;
		border-radius: 14px;
	}

	&__label {
		font-weight: 600;
	}

	&__active {
		background: var(--c-inset);
		color: inherit;
	}
}
</style>
