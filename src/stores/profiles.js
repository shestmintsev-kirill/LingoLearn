import { deleteField, setDoc, updateDoc } from 'firebase/firestore'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { userSettingsDoc } from '@/helpers/firestoreUser'
import { applyWrite, loadDoc } from '@/helpers/offline'
import {
	buildDefaultProfile,
	buildNewProfile,
	createProfileId,
	DEFAULT_PROFILE_ID,
	resolveActiveProfileId,
	toProfilesList
} from '@/helpers/profiles'
import { useAuthStore } from './auth'

export const useProfilesStore = defineStore('profiles', () => {
	const authStore = useAuthStore()

	const profilesById = ref({})
	const activeProfileId = ref(null)

	const profiles = computed(() => toProfilesList(profilesById.value))
	const activeProfile = computed(() => profiles.value.find(({ id }) => id === activeProfileId.value) ?? null)

	const getSettingsRef = () => userSettingsDoc(authStore.user.uid)
	// Merges field by field, so devices do not overwrite each other's profiles
	const save = (patch) => applyWrite(setDoc(getSettingsRef(), patch, { merge: true }))

	const loadProfiles = async () => {
		const settings = (await loadDoc(getSettingsRef())).data() ?? {}
		const hasProfiles = Object.keys(settings.profiles ?? {}).length > 0

		profilesById.value = hasProfiles ? settings.profiles : { [DEFAULT_PROFILE_ID]: buildDefaultProfile(settings) }
		activeProfileId.value = resolveActiveProfileId(profiles.value, settings.activeProfileId)

		if (!hasProfiles) await save({ profiles: profilesById.value, activeProfileId: activeProfileId.value })
	}

	const switchProfile = async (id) => {
		if (id === activeProfileId.value || !profilesById.value[id]) return
		activeProfileId.value = id
		await save({ activeProfileId: id })
	}

	const createProfile = async ({ name, lang }) => {
		const id = createProfileId()
		const profile = buildNewProfile({ name, lang })
		profilesById.value = { ...profilesById.value, [id]: profile }
		activeProfileId.value = id
		await save({ profiles: { [id]: profile }, activeProfileId: id })
	}

	const updateProfile = async (id, patch) => {
		if (!profilesById.value[id]) return
		profilesById.value = { ...profilesById.value, [id]: { ...profilesById.value[id], ...patch } }
		await save({ profiles: { [id]: patch } })
	}

	const removeProfile = async (id) => {
		if (!profilesById.value[id] || profiles.value.length < 2) return
		await applyWrite(updateDoc(getSettingsRef(), { [`profiles.${id}`]: deleteField() }))
		const { [id]: removed, ...rest } = profilesById.value // eslint-disable-line no-unused-vars
		// Removed first, so a pending settings save cannot write the profile back
		profilesById.value = rest
		if (activeProfileId.value === id) await switchProfile(profiles.value[0].id)
	}

	return {
		profilesById,
		activeProfileId,
		profiles,
		activeProfile,
		loadProfiles,
		switchProfile,
		createProfile,
		updateProfile,
		removeProfile
	}
})
