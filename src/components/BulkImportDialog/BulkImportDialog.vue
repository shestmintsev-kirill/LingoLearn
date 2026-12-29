<template>
	<q-dialog
		ref="dialogRef"
		persistent
		@hide="onDialogHide"
	>
		<q-card class="app-dialog import-dialog">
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

			<div class="import-dialog__body">
				<p
					v-if="!fileName"
					class="app-muted q-mb-md"
				>
					Choose a file saved with Export cards to bring back the cards of this profile with their progress.
				</p>

				<input
					ref="fileInput"
					type="file"
					accept=".json,application/json,text/plain"
					hidden
					@change="onFileChosen"
				>
				<div
					v-if="fileName"
					class="import-file q-mb-md"
				>
					<q-icon
						:name="iconFile"
						size="24px"
					/>
					<span class="import-file__name">{{ fileName }}</span>
					<q-btn
						flat
						color="primary"
						label="Change"
						@click="fileInput.click()"
					/>
				</div>
				<template v-else>
					<q-btn
						outline
						color="primary"
						class="full-width btn-large q-mb-md"
						:icon="iconFile"
						label="Choose file"
						@click="fileInput.click()"
					/>

					<p class="app-muted q-mb-md">Or paste JSON with word, translate and optional example and topics fields.</p>

					<q-input
						v-model="jsonInput"
						type="textarea"
						outlined
						autogrow
						label="JSON"
						:rows="6"
						class="q-mb-sm"
						@update:model-value="onTextChange"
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
				</template>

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
						<div class="text-weight-bold">{{ previewTitle }}</div>
						<q-btn
							v-if="hasUnselectedNewItems"
							flat
							dense
							color="primary"
							label="Select all new"
							@click="selectAllNew"
						/>
					</div>

					<q-list
						bordered
						class="preview-list"
					>
						<q-item
							:key="index"
							v-for="(item, index) in items"
							tag="label"
							:disable="!item.isValid"
							:class="{ 'invalid-item': !item.isValid }"
						>
							<q-item-section side>
								<q-checkbox
									v-model="item.selected"
									:disable="!item.isValid"
									color="primary"
									:aria-label="item.word || 'Missing word'"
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
								<TopicTags :topics="item.topics" />
							</q-item-section>

							<q-item-section
								v-if="item.progress && !item.isDuplicate"
								side
							>
								<span class="import-level">Level {{ item.progress.level }}</span>
							</q-item-section>

							<q-item-section
								v-if="item.isDuplicate"
								side
							>
								<span class="import-duplicate">Exists</span>
							</q-item-section>
						</q-item>
					</q-list>
				</template>
			</div>

			<q-btn
				unelevated
				color="primary"
				class="import-dialog__submit full-width btn-large"
				:label="uploadLabel"
				:loading="isUploading"
				:disable="selectedCount === 0 || !!parseError"
				@click="onUpload"
			/>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { useDialogPluginComponent } from 'quasar'
import { computed, ref } from 'vue'
import { useClipboard } from '@vueuse/core'
import { reportError } from '@/services/errorReport'
import { countCards } from '@/helpers/text'
import { useCardsStore } from '@/stores/cards'
import { useProfilesStore } from '@/stores/profiles'
import TopicTags from '@/components/TopicTags/TopicTags.vue'
import { BULK_IMPORT_JSON_EXAMPLE, parseBulkWordsJson } from '@/helpers/bulkImport'
import { iconClose, iconCopy, iconFile } from '@/common/icons'
import $snackBar from '@/services/snackBar'

defineEmits([...useDialogPluginComponent.emits])

const cardsStore = useCardsStore()
const profilesStore = useProfilesStore()
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()
const { copy } = useClipboard()

const jsonInput = ref('')
const fileInput = ref(null)
const fileName = ref('')
const items = ref([])
const parseError = ref(null)
const isUploading = ref(false)

const selectedCount = computed(() => items.value.filter((item) => item.selected && item.isValid).length)
const uploadLabel = computed(() => (selectedCount.value ? `Import ${countCards(selectedCount.value)}` : 'Import'))
const hasUnselectedNewItems = computed(() =>
	items.value.some((item) => item.isValid && !item.isDuplicate && !item.selected)
)

const previewTitle = computed(() => {
	const count = (predicate) => items.value.filter(predicate).length
	const newCount = count((item) => item.isValid && !item.isDuplicate)
	const duplicateCount = count((item) => item.isDuplicate)
	if (duplicateCount === items.value.length) return 'All these cards already exist'
	return duplicateCount ? `${newCount} new, ${duplicateCount} already exist` : `Preview (${items.value.length})`
})

const parseJson = (text) => {
	const { items: parsedItems, error } = parseBulkWordsJson(text, cardsStore.getCards, profilesStore.activeProfile)
	items.value = parsedItems
	parseError.value = error
}

const onTextChange = (text) => {
	fileName.value = ''
	parseJson(text)
}

const onFileChosen = async ({ target }) => {
	const [file] = target.files
	if (!file) return
	try {
		const text = await file.text()
		jsonInput.value = '' // the text of a big file would only get in the way
		fileName.value = file.name
		parseJson(text)
		if (!text.trim()) parseError.value = 'The file is empty'
	} catch (error) {
		reportError(error, 'import.file')
		$snackBar.error('Could not read the file')
	} finally {
		target.value = '' // lets the same file be chosen again
	}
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
		.map(({ word, translate, example, topics, progress }) => ({ word, translate, example, topics, progress }))

	if (!wordsToUpload.length) return

	isUploading.value = true
	try {
		await cardsStore.bulkAddWords(wordsToUpload)
		$snackBar.success(`Added ${countCards(wordsToUpload.length)}`)
		onDialogOK()
	} catch (error) {
		// The dialog stays open to try again
		reportError(error, 'cards.import')
		$snackBar.error('Something went wrong')
	} finally {
		isUploading.value = false
	}
}
</script>

<style lang="scss" scoped>
.import-dialog {
	display: flex;
	flex-direction: column;
	overflow: hidden;

	// The button below stays in sight however long the list is
	&__body {
		min-height: 0;
		margin-right: -14px; // room for the scrollbar
		padding-right: 14px;
		overflow: auto;
		overscroll-behavior: contain;
		touch-action: pan-y;

		:deep(textarea) {
			max-height: 160px;
			overflow: auto !important;
		}
	}

	&__submit {
		flex: none;
		margin-top: 16px;
	}
}

.preview-list {
	border-color: var(--c-line);
	border-radius: 16px;
	overflow-wrap: anywhere;

	.q-item {
		padding: 8px 12px 8px 4px;
	}

	.q-item__section--side:first-child {
		padding-right: 4px;
	}
}

.import-error,
.invalid-item {
	background: var(--c-learn-soft);
}

.import-error {
	color: var(--c-learn);
}

.import-file {
	display: flex;
	align-items: center;
	gap: 12px;
	min-height: 52px;
	padding: 4px 4px 4px 16px;
	border-radius: 16px;
	background: var(--c-inset);

	&__name {
		flex: 1;
		min-width: 0;
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
}

.import-level {
	font-size: 13px;
}

.import-duplicate {
	color: var(--c-learn);
	font-size: 13px;
	font-weight: 600;
}
</style>
