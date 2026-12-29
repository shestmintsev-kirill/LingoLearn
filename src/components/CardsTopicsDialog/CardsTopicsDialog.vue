<template>
	<q-dialog
		ref="dialogRef"
		@hide="onDialogHide"
	>
		<q-card class="app-dialog">
			<div class="app-dialog__head">
				<h2 class="app-dialog__title">Topics of {{ countCards(cards.length) }}</h2>
				<q-btn
					flat
					class="icon-btn"
					:icon="iconClose"
					aria-label="Close"
					@click="onDialogCancel"
				/>
			</div>
			<p
				v-if="initial.partial.length"
				class="app-muted q-mb-md"
			>
				Outlined topics belong only to some of these cards.
			</p>
			<TopicPicker
				v-model="selected"
				v-model:partial="partial"
				v-model:draft="draft"
			/>
			<q-btn
				unelevated
				color="primary"
				class="full-width btn-large q-mt-md"
				label="Save"
				:disable="!isChanged"
				:loading="isSaving"
				@click="save"
			/>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { countCards } from '@/helpers/text'
import { useDialogPluginComponent } from 'quasar'
import { computed, ref } from 'vue'
import { useTopicsStore } from '@/stores/topics'
import TopicPicker from '@/components/TopicPicker/TopicPicker.vue'
import { getSharedTopics, isSameTopics } from '@/helpers/topics'
import { iconClose } from '@/common/icons'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'

defineEmits([...useDialogPluginComponent.emits])
const props = defineProps({
	cards: { type: Array, required: true }
})

const topicsStore = useTopicsStore()
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()

const initial = getSharedTopics(props.cards)
const selected = ref(initial.selected)
const partial = ref(initial.partial)
const draft = ref('')
const isSaving = ref(false)
const isChanged = computed(
	() => Boolean(draft.value?.trim()) || !isSameTopics(selected.value, initial.selected) || !isSameTopics(partial.value, initial.partial)
)

const save = async () => {
	isSaving.value = true
	try {
		await topicsStore.setTopics(props.cards, { selected: [...selected.value, draft.value], partial: partial.value })
		snackBar.success('Topics saved')
		onDialogOK()
	} catch (error) {
		reportError(error, 'topics.save')
		snackBar.error('Something went wrong')
	} finally {
		isSaving.value = false
	}
}
</script>
