<template>
	<q-dialog
		ref="dialogRef"
		persistent
		@hide="onDialogHide"
	>
		<q-card class="app-dialog">
			<div class="app-dialog__head">
				<h2 class="app-dialog__title">Import cards</h2>
				<q-btn
					flat
					class="icon-btn"
					:icon="iconClose"
					aria-label="Close"
					@click="onDialogCancel"
				/>
			</div>

			<div>
				<p class="app-muted q-mb-md">Paste JSON with word, translate and optional example fields, or the text of an exported file.</p>

				<q-input
					v-model="jsonInput"
					type="textarea"
					outlined
					autogrow
					label="JSON"
					:rows="6"
					class="q-mb-sm"
					@update:model-value="parseJson"
				/>

				<div class="row items-center q-mb-md">
					<q-btn
						flat
						dense
						color="primary"
						:icon="iconCopy"
						label="Copy example"
						@click="copyExample"
					/>
				</div>

				<q-banner
					v-if="parseError"
					class="import-error q-mb-md"
					rounded
					dense
				>
					{{ parseError }}
				</q-banner>

				<template v-if="items.length">
					<div class="row items-center justify-between q-mb-sm">
						<div class="text-weight-bold">Preview ({{ items.length }})</div>
						<q-btn
							flat
							dense
							color="primary"
							label="Select all new"
							:disable="!hasUnselectedNewItems"
							@click="selectAllNew"
						/>
					</div>

					<q-list
						bordered
						class="preview-list q-mb-md"
					>
						<q-item
							:key="index"
							v-for="(item, index) in items"
							:class="{ 'invalid-item': !item.isValid }"
						>
							<q-item-section side>
								<q-checkbox
									v-model="item.selected"
									:disable="!item.isValid"
									color="primary"
								/>
							</q-item-section>

							<q-item-section>
								<q-item-label :class="{ 'text-negative': !item.isValid }">
									{{ item.word || 'Missing word' }}
								</q-item-label>
								<q-item-label class="app-muted">
									{{ item.translate || 'Missing translation' }}
								</q-item-label>
								<q-item-label
									v-if="item.example"
									caption
								>
									{{ item.example }}
								</q-item-label>
							</q-item-section>

							<q-item-section
								v-if="item.isDuplicate"
								side
							>
								<span class="import-duplicate">Already exists</span>
							</q-item-section>
						</q-item>
					</q-list>
				</template>

				<q-btn
					unelevated
					color="primary"
					class="full-width btn-large"
					:label="uploadLabel"
					:loading="isUploading"
					:disable="selectedCount === 0 || !!parseError"
					@click="onUpload"
				/>
			</div>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { useDialogPluginComponent } from 'quasar'
import { computed, ref } from 'vue'
import { useClipboard } from '@vueuse/core'
import { useCardsStore } from '@/stores/cards'
import { useProfilesStore } from '@/stores/profiles'
import { BULK_IMPORT_JSON_EXAMPLE, parseBulkWordsJson } from '@/helpers/bulkImport'
import { iconClose, iconCopy } from '@/common/icons'
import $snackBar from '@/services/snackBar'

defineEmits([...useDialogPluginComponent.emits])

const cardsStore = useCardsStore()
const profilesStore = useProfilesStore()
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()
const { copy } = useClipboard()

const jsonInput = ref('')
const items = ref([])
const parseError = ref(null)
const isUploading = ref(false)

const selectedCount = computed(() => items.value.filter((item) => item.selected && item.isValid).length)
const uploadLabel = computed(() => (selectedCount.value ? `Import ${selectedCount.value} ${selectedCount.value === 1 ? 'card' : 'cards'}` : 'Import'))
const hasUnselectedNewItems = computed(() =>
	items.value.some((item) => item.isValid && !item.isDuplicate && !item.selected)
)

const parseJson = () => {
	const { items: parsedItems, error } = parseBulkWordsJson(jsonInput.value, cardsStore.cards ?? [], profilesStore.activeProfile)
	items.value = parsedItems
	parseError.value = error
}

const selectAllNew = () => {
	items.value.forEach((item) => {
		if (item.isValid && !item.isDuplicate) item.selected = true
	})
}

const copyExample = () => {
	copy(BULK_IMPORT_JSON_EXAMPLE)
	$snackBar.success('Copied!')
}

const onUpload = async () => {
	const wordsToUpload = items.value
		.filter((item) => item.selected && item.isValid)
		.map(({ word, translate, example }) => ({ word, translate, example }))

	if (!wordsToUpload.length) return

	isUploading.value = true
	try {
		await cardsStore.bulkAddWords(wordsToUpload)
		onDialogOK()
	} catch {
		// the store has shown the error, the dialog stays open to try again
	} finally {
		isUploading.value = false
	}
}
</script>

<style lang="scss" scoped>
.preview-list {
	max-height: 280px;
	overflow: auto;
	border-color: var(--c-line);
	border-radius: 16px;
	overflow-wrap: anywhere;
	touch-action: pan-y;
}

.import-error,
.invalid-item {
	background: var(--c-learn-soft);
}

.import-error {
	color: var(--c-learn);
}

.import-duplicate {
	color: var(--c-learn);
	font-size: 13px;
	font-weight: 600;
}
</style>
