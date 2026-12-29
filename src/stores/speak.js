import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useProfilesStore } from './profiles'
import { useSpeechSynthesis } from '@vueuse/core'
import { useAppStore } from './app'
import { reportError } from '@/services/errorReport'
import $snackBar from '@/services/snackBar'

export const useSpeakStore = defineStore('speak', () => {
	const appStore = useAppStore()
	const profilesStore = useProfilesStore()

	const voices = ref([])
	const pitch = ref(1)
	const rate = ref(1)
	const speechSynthesis = window.speechSynthesis
	const currentVoice = ref(null)
	const speakingText = ref('')
	const currentLanguage = ref('en')
	const withShuffle = ref(true)
	const typeAnswers = ref(false)
	const autoPlay = ref(true)
	const showExamples = ref(true)
	const isRestoringSettings = ref(false)
	const settingsHydrated = ref(false)
	const pendingSavedVoice = ref(null)
	const isSafariVoiceInitialized = ref(false)

	const voicesAccordingByLang = computed(() => voices.value.filter((voice) => voice.lang.startsWith(currentLanguage.value)))
	const speech = useSpeechSynthesis(speakingText, {
		lang: currentLanguage, // for devices without a list of voices
		voice: computed(() => voicesAccordingByLang.value[currentVoice.value?.index]),
		rate,
		pitch
	})

	const getPreparedVoices = computed(() =>
		voicesAccordingByLang.value.map((voice, index) => ({
			name: voice.name,
			lang: voice.lang,
			label: `${voice.name} (${voice.lang})`,
			index
		}))
	)
	/** 'mixed' | 'word' | 'typing', see StudyModeSheet. Typing leaves the shuffle as it was */
	const studyMode = computed({
		get: () => {
			if (typeAnswers.value) return 'typing'
			return withShuffle.value ? 'mixed' : 'word'
		},
		set: (mode) => {
			typeAnswers.value = mode === 'typing'
			if (mode !== 'typing') withShuffle.value = mode === 'mixed'
		}
	})
	const isSpeaking = computed(() => speech.isPlaying.value)

	const speak = (textToSpeak) => {
		if (isSpeaking.value && textToSpeak === speakingText.value) {
			stopSpeak()
			return
		}
		if (speech.status.value === 'pause') {
			speechSynthesis.resume()
		} else {
			speakingText.value = textToSpeak
			speech.speak()
		}
	}

	/** Reads a word that has just appeared. Unlike the button, it does not stop the same word */
	const autoSpeak = (text) => {
		const isRead = isSpeaking.value && text === speakingText.value
		if (autoPlay.value && text && !isRead) speak(text)
	}

	const stopSpeak = () => {
		speech.stop()
	}

	const resolveCurrentVoice = () => {
		const prepared = getPreparedVoices.value
		if (!prepared.length) return

		const saved = pendingSavedVoice.value
		if (saved?.label) {
			currentVoice.value =
				prepared.find((voice) => voice.label === saved.label) ?? prepared[0]
		} else if (!currentVoice.value) {
			const safariCondition = (voice) => voice.label.includes('Samantha') || voice.label.includes('Саманта')
			if (appStore.isSafari) {
				currentVoice.value = prepared.find(safariCondition) ?? prepared.at(-1)
			} else {
				currentVoice.value = prepared.at(-1) ?? prepared[0]
			}
		}
		pendingSavedVoice.value = null
	}

	let saveSettingsTimer = null
	let hydrationTimer = null
	let lastSaveToastAt = 0

	/** Restoring settings is not a change made by the user, so it is not saved */
	const pauseSaving = () => {
		settingsHydrated.value = false
		clearTimeout(hydrationTimer)
		hydrationTimer = setTimeout(() => {
			settingsHydrated.value = true
		}, 800)
	}

	const applyProfileSettings = (profile) => {
		isRestoringSettings.value = true
		stopSpeak()
		pendingSavedVoice.value = profile.currentVoice
		currentVoice.value = null
		rate.value = profile.rate
		pitch.value = profile.pitch
		withShuffle.value = profile.withShuffle
		typeAnswers.value = profile.typeAnswers
		autoPlay.value = profile.autoPlay
		showExamples.value = profile.showExamples
		currentLanguage.value = profile.lang
		resolveCurrentVoice()
		isRestoringSettings.value = false
		pauseSaving()
	}

	const saveUserSettings = async ({ showToast = true, profileId = profilesStore.activeProfileId } = {}) => {
		try {
			await profilesStore.updateProfile(profileId, {
				pitch: pitch.value,
				rate: rate.value,
				currentVoice: currentVoice.value,
				lang: currentLanguage.value,
				withShuffle: withShuffle.value,
				typeAnswers: typeAnswers.value,
				autoPlay: autoPlay.value,
				showExamples: showExamples.value
			})
			if (showToast) {
				const now = Date.now()
				if (now - lastSaveToastAt > 2000) {
					$snackBar.success('Saved!')
					lastSaveToastAt = now
				}
			}
		} catch (error) {
			$snackBar.error('Settings were not saved')
			reportError(error, 'settings.save')
		}
	}

	watch(
		() => profilesStore.activeProfileId,
		(id, prevId) => {
			if (saveSettingsTimer) {
				clearTimeout(saveSettingsTimer)
				saveSettingsTimer = null
				saveUserSettings({ showToast: false, profileId: prevId })
			}
			if (id) applyProfileSettings(profilesStore.activeProfile)
		},
		{ flush: 'sync' }
	)

	const getSettingsKey = ({ pitch, rate, lang, withShuffle, typeAnswers, autoPlay, showExamples, currentVoice }) =>
		JSON.stringify([pitch, rate, lang, withShuffle, typeAnswers, autoPlay, showExamples, currentVoice?.label ?? null])

	// Settings of the open profile changed on another device. Without this the next save here would bring the old ones back
	watch(
		() => profilesStore.activeProfile,
		(profile, prevProfile) => {
			if (!profile || profile.id !== prevProfile?.id || saveSettingsTimer) return
			const saved = getSettingsKey(profile)
			if (saved === getSettingsKey(prevProfile)) return
			const current = getSettingsKey({
				pitch: pitch.value,
				rate: rate.value,
				lang: currentLanguage.value,
				withShuffle: withShuffle.value,
				typeAnswers: typeAnswers.value,
				autoPlay: autoPlay.value,
				showExamples: showExamples.value,
				currentVoice: currentVoice.value
			})
			if (saved !== current) applyProfileSettings(profile)
		},
		{ flush: 'sync' }
	)

	const scheduleSaveUserSettings = () => {
		if (isRestoringSettings.value || !settingsHydrated.value) return
		clearTimeout(saveSettingsTimer)
		saveSettingsTimer = setTimeout(() => {
			saveSettingsTimer = null
			saveUserSettings({ showToast: true })
		}, 500)
	}

	const loadVoices = () => {
		const availableVoices = speechSynthesis.getVoices()
		if (!availableVoices.length) return

		voices.value = availableVoices
		if (!currentVoice.value) pauseSaving()
		resolveCurrentVoice()

		if (appStore.isSafari && !isSafariVoiceInitialized.value) {
			isSafariVoiceInitialized.value = true
			setTimeout(() => speak(' '), 100)
		}
	}

	const setSpeechSynthesis = () => {
		loadVoices()
		speechSynthesis.onvoiceschanged = loadVoices
	}

	watch(
		currentLanguage,
		() => {
			if (isRestoringSettings.value) return
			if (getPreparedVoices.value.length) {
				currentVoice.value = getPreparedVoices.value[0]
			}
			scheduleSaveUserSettings()
		},
		{ flush: 'sync' }
	)

	watch([pitch, rate, currentVoice, withShuffle, typeAnswers, autoPlay, showExamples], scheduleSaveUserSettings, { deep: true })

	return {
		voices,
		pitch,
		rate,
		currentVoice,
		getPreparedVoices,
		withShuffle,
		typeAnswers,
		studyMode,
		autoPlay,
		showExamples,
		saveUserSettings,
		setSpeechSynthesis,
		speak,
		autoSpeak,
		stopSpeak,
		isSpeaking,
		speakingText,
		currentLanguage
	}
})
