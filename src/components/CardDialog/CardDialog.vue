<template>
	<q-dialog
		ref="dialogRef"
		persistent
		@hide="onDialogHide"
	>
		<q-card class="app-dialog">
			<div class="app-dialog__head">
				<h2 class="app-dialog__title">{{ isEditMode ? 'Edit card' : 'New card' }}</h2>
				<q-btn
					flat
					class="icon-btn"
					:icon="iconClose"
					aria-label="Close"
					@click="onDialogCancel"
				/>
			</div>
			<q-form
				class="card-form"
				@submit="onSubmit"
				@reset="onReset"
			>
				<q-input
					v-model="form.word"
					autogrow
					autocapitalize="off"
					outlined
					label="Word *"
					lazy-rules
					:rules="rules.word"
				>
					<template
						v-slot:append
						v-if="clipboardIsSupported"
					>
						<q-btn
							round
							dense
							:disable="!form.word?.length"
							flat
							:icon="iconCopy"
							aria-label="Copy word"
							@click="copyWordValue"
						/>
					</template>
					<template
						v-slot:prepend
						v-if="speechRecognitionIsSupported"
					>
						<q-btn
							round
							dense
							:disable="sourceRecognition ? sourceRecognition !== 'word' : false"
							:flat="!(isListening && sourceRecognition === 'word')"
							:color="isListening && sourceRecognition === 'word' ? 'red' : undefined"
							:icon="iconMic"
							aria-label="Dictate"
							@click="speechRecognitionHandler('word')"
						/>
					</template>
				</q-input>
				<q-input
					v-model="form.translate"
					autogrow
					autocapitalize="off"
					outlined
					label="Translation *"
					lazy-rules
					:rules="[(val) => !!val?.trim() || 'Please type something']"
				/>

				<q-input
					v-model="form.example"
					autogrow
					autocapitalize="off"
					outlined
					label="Example"
				>
					<template
						v-slot:prepend
						v-if="speechRecognitionIsSupported"
					>
						<q-btn
							round
							dense
							:disable="sourceRecognition ? sourceRecognition !== 'example' : false"
							:flat="!(isListening && sourceRecognition === 'example')"
							:color="isListening && sourceRecognition === 'example' ? 'red' : undefined"
							:icon="iconMic"
							aria-label="Dictate"
							@click="speechRecognitionHandler('example')"
						/>
					</template>
				</q-input>

				<div class="card-form__actions">
					<q-btn
						flat
						type="reset"
						color="primary"
						class="btn-large"
						label="Clear"
					/>
					<q-btn
						unelevated
						type="submit"
						color="primary"
						class="btn-large card-form__save"
						label="Save"
						:disable="isSaveDisabled"
						:loading="isSaving"
					/>
				</div>
			</q-form>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { useDialogPluginComponent } from 'quasar'
import { computed, onMounted, ref, watch } from 'vue'
import { useCardsStore } from '@/stores/cards'
import { useClipboard, useSpeechRecognition } from '@vueuse/core'
import { useAppStore } from '@/stores/app'
import { useSpeakStore } from '@/stores/speak'
import $snackBar from '@/services/snackBar'
import helpers from '@/helpers'
import { iconClose, iconCopy, iconMic } from '@/common/icons'

defineEmits([...useDialogPluginComponent.emits])
const props = defineProps({
	card: [Object, null],
	updateCallBack: {
		type: Function,
		default: () => ({})
	}
})

const appStore = useAppStore()
const speakStore = useSpeakStore()
const cardsStore = useCardsStore()
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()
const speechRecognitionLangMap = {
	en: 'en-US',
	it: 'it-IT',
	fr: 'fr-FR'
}
const recognitionLang = computed(() => speechRecognitionLangMap[speakStore.currentLanguage] || 'en-US')
const {
	isSupported,
	isListening,
	result: speechResult,
	start: startRecognition,
	stop: stopRecognition
} = useSpeechRecognition({ lang: recognitionLang, continuous: true, interimResults: true })

let speechTimeout

const form = ref({
	word: '',
	translate: '',
	example: ''
})
const sourceRecognition = ref('')
const isSaving = ref(false)
const { copy, isSupported: clipboardIsSupported } = useClipboard({ source: form.value.word })

const speechRecognitionIsSupported = computed(() => {
	return isSupported.value && !appStore.isPwa && !appStore.isMobileDevice // isPwa, isMobileDevice because of nowadays iOS PWA don't support permissions allow
})
const rules = computed(() => {
	return {
		word: [
			(val) => !!val?.trim() || 'Please type something',
			(val) => {
				const word = val.toLowerCase()
				const isUnchanged = isEditMode.value && props.card.word?.toLowerCase() === word
				return isUnchanged || !cardsStore.cards.some((card) => card.word?.toLowerCase() === word) || 'Word already exists'
			}
		]
	}
})
const isEditMode = computed(() => !!props.card && Object.keys(props.card).length)
const isSaveDisabled = computed(() => {
	if (!isEditMode.value) return false
	const { word, translate, example } = props.card
	const initCard = { word, translate, example }
	return helpers.isEqualObjects(form.value, initCard)
})

watch(speechResult, (result) => {
	form.value[sourceRecognition.value] = result

	clearTimeout(speechTimeout)
	speechTimeout = setTimeout(() => {
		stopRecognition()
		sourceRecognition.value = ''
	}, 2500)
})

onMounted(() => {
	if (isEditMode.value) {
		const { word, translate, example } = props.card
		form.value = { word, translate, example }
	}
})

const speechRecognitionHandler = (sourceName) => {
	if (isListening.value) {
		stopRecognition()
		sourceRecognition.value = ''
	} else {
		sourceRecognition.value = sourceName
		startRecognition()
	}
}

const copyWordValue = () => {
	copy(form.value.word)
	$snackBar.success('Copied!')
}

const onSubmit = async () => {
	isSaving.value = true
	try {
		if (isEditMode.value) await cardsStore.updateCard(props.card.id, form.value)
		else await cardsStore.addNewWord(form.value)
		props.updateCallBack({ ...form.value, id: props.card?.id })
		onDialogOK()
	} catch (error) {
		console.warn(error)
		$snackBar.error('Something went wrong')
	} finally {
		isSaving.value = false
	}
}

const onReset = () => {
	form.value = {
		word: '',
		translate: '',
		example: ''
	}
}
</script>

<style lang="scss" scoped>
.card-form {
	display: flex;
	flex-direction: column;
	gap: 4px;

	&__actions {
		display: flex;
		gap: 8px;
		margin-top: 16px;
	}

	&__save {
		flex: 1;
	}
}
</style>
