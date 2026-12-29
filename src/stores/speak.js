import { useSpeechSynthesis } from '@vueuse/core'
import { defineStore, storeToRefs } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { getVoiceName, isJunkVoice } from '@/helpers/voices'
import { useAppStore } from './app'
import { useProfilesStore } from './profiles'
import { useSettingsStore } from './settings'

/** Reads words aloud in the language and voice of the open profile */
export const useSpeakStore = defineStore('speak', () => {
	const appStore = useAppStore()
	const profilesStore = useProfilesStore()
	const settingsStore = useSettingsStore()
	const { lang, pitch, rate } = storeToRefs(settingsStore)
	const { speechSynthesis } = window

	const voices = shallowRef([])
	const speakingText = ref('')

	const langVoices = computed(() => voices.value.filter((voice) => voice.lang.startsWith(lang.value) && !isJunkVoice(voice)))
	const getPreparedVoices = computed(() =>
		langVoices.value.map((voice, index) => ({ name: voice.name, lang: voice.lang, label: `${getVoiceName(voice)} (${voice.lang})`, index }))
	)

	const getSavedVoice = () => {
		const saved = settingsStore.currentVoice?.label
		// It used to be saved under its name in the language of the device
		return getPreparedVoices.value.find((voice) => voice.label === saved || `${voice.name} (${voice.lang})` === saved)
	}
	const getDefaultVoice = () => {
		const prepared = getPreparedVoices.value
		if (settingsStore.currentVoice?.label) return prepared[0] // the saved one is not on this device
		const samantha = appStore.isSafari && prepared.find(({ label }) => label.includes('Samantha'))
		return samantha || prepared.at(-1)
	}
	/** The voice to read with. The saved one stays in the settings even if this device does not have it */
	const currentVoice = computed({
		get: () => getSavedVoice() ?? getDefaultVoice() ?? null,
		set: (voice) => {
			settingsStore.currentVoice = voice
		}
	})
	const currentLanguage = computed({
		get: () => lang.value,
		set: (value) => {
			settingsStore.lang = value
			settingsStore.currentVoice = getPreparedVoices.value[0] ?? null
		}
	})

	const speech = useSpeechSynthesis(speakingText, {
		lang, // for devices without a list of voices
		voice: computed(() => langVoices.value[currentVoice.value?.index]),
		rate,
		pitch
	})
	const isSpeaking = computed(() => speech.isPlaying.value)

	// VueUse goes on "playing" after an error. When a word is replaced by the next one it is not the end
	watch(
		speech.error,
		(event) => {
			const isReplaced = ['interrupted', 'canceled'].includes(event?.error) && (speechSynthesis.speaking || speechSynthesis.pending)
			if (!isReplaced) speech.isPlaying.value = false
		},
		{ flush: 'sync' }
	)

	const stopSpeak = () => speech.stop()

	const speak = (text) => {
		if (isSpeaking.value && text === speakingText.value) {
			stopSpeak()
		} else if (speech.status.value === 'pause') {
			speechSynthesis.resume()
		} else {
			speakingText.value = text
			speech.speak()
		}
	}

	/** Reads a word that has just appeared. Unlike the button, it does not stop the same word */
	const autoSpeak = (text) => {
		const isRead = isSpeaking.value && text === speakingText.value
		if (settingsStore.autoPlay && text && !isRead) speak(text)
	}

	watch(() => profilesStore.activeProfileId, stopSpeak)

	let isSafariReady = false
	const loadVoices = () => {
		const available = speechSynthesis.getVoices()
		if (!available.length) return
		voices.value = available

		if (appStore.isSafari && !isSafariReady) {
			isSafariReady = true
			setTimeout(() => speak(' '), 100)
		}
	}
	const setSpeechSynthesis = () => {
		loadVoices()
		speechSynthesis.onvoiceschanged = loadVoices
	}

	return { currentVoice, currentLanguage, getPreparedVoices, speakingText, isSpeaking, setSpeechSynthesis, speak, autoSpeak, stopSpeak }
})
