import { defineStore } from 'pinia'
import { computed, shallowReactive, toRefs, watch } from 'vue'
import { defaultProfileSettings, pickProfileSettings } from '@/helpers/profiles'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'
import { useProfilesStore } from './profiles'

const SAVE_DELAY_MS = 500
const TOAST_PAUSE_MS = 2000

/** Settings of the open profile. A new one is added only to defaultProfileSettings */
export const useSettingsStore = defineStore('settings', () => {
	const profilesStore = useProfilesStore()

	const settings = shallowReactive({ ...defaultProfileSettings })
	/** 'mixed' | 'word' | 'typing', see StudyModeSheet. Typing leaves the shuffle as it was */
	const studyMode = computed({
		get: () => {
			if (settings.typeAnswers) return 'typing'
			return settings.withShuffle ? 'mixed' : 'word'
		},
		set: (mode) => {
			settings.typeAnswers = mode === 'typing'
			if (mode !== 'typing') settings.withShuffle = mode === 'mixed'
		}
	})

	let saveTimer = null
	let lastToastAt = 0

	const stopTimer = () => {
		clearTimeout(saveTimer)
		saveTimer = null
	}

	/** To compare settings. Of a voice only the name matters: its place in the list is different on every device */
	const getKey = (source) => {
		const picked = pickProfileSettings(source)
		return JSON.stringify({ ...picked, currentVoice: picked.currentVoice?.label ?? null })
	}

	const restore = (profile) => Object.assign(settings, pickProfileSettings(profile))

	const save = async (profileId, { withToast = true } = {}) => {
		try {
			await profilesStore.updateProfile(profileId, { ...settings })
			if (!withToast || Date.now() - lastToastAt < TOAST_PAUSE_MS) return
			snackBar.success('Saved!')
			lastToastAt = Date.now()
		} catch (error) {
			reportError(error, 'settings.save')
			snackBar.error('Settings were not saved')
		}
	}

	watch(
		() => profilesStore.activeProfileId,
		(id, prevId) => {
			if (saveTimer) {
				stopTimer()
				save(prevId, { withToast: false })
			}
			if (id) restore(profilesStore.activeProfile)
		},
		{ flush: 'sync', immediate: true }
	)

	// Changed on another device. Without this the next save here would bring the old settings back
	watch(
		() => profilesStore.activeProfile,
		(profile, prevProfile) => {
			if (profile && profile.id === prevProfile?.id && !saveTimer) restore(profile)
		},
		{ flush: 'sync' }
	)

	// Restored settings are equal to those of the profile, so only changes made by the user are saved
	watch(
		() => getKey(settings),
		(key) => {
			stopTimer()
			const { activeProfile } = profilesStore
			if (!activeProfile || key === getKey(activeProfile)) return
			saveTimer = setTimeout(() => {
				saveTimer = null
				save(activeProfile.id)
			}, SAVE_DELAY_MS)
		},
		{ flush: 'sync' }
	)

	return { ...toRefs(settings), studyMode }
})
