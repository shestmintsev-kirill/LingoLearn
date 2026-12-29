import { getLanguageLabel } from '@/common/languages'

/** Owns every card saved before profiles existed: those have no profileId */
export const DEFAULT_PROFILE_ID = 'default'

export const defaultProfileSettings = {
	lang: 'en',
	currentVoice: null,
	pitch: 1,
	rate: 1,
	withShuffle: true,
	typeAnswers: false,
	autoPlay: true,
	showExamples: true
}

/** The limit of browsers. Older versions let choose more */
export const MAX_PITCH = 2

export const pickProfileSettings = (source = {}) => {
	const settings = Object.fromEntries(Object.entries(defaultProfileSettings).map(([key, value]) => [key, source[key] ?? value]))
	return { ...settings, pitch: Math.min(settings.pitch, MAX_PITCH) }
}

/** Turns account-wide settings saved before profiles existed into the first profile */
export const buildDefaultProfile = (settings = {}) => {
	const profileSettings = pickProfileSettings(settings)
	return { ...profileSettings, name: getLanguageLabel(profileSettings.lang), createdAt: '' }
}

export const buildNewProfile = ({ name, lang }) => ({
	...defaultProfileSettings,
	name: name.trim(),
	lang,
	createdAt: new Date().toISOString()
})

export const createProfileId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export const toProfilesList = (profilesById = {}) =>
	Object.entries(profilesById)
		.map(([id, profile]) => ({ ...defaultProfileSettings, name: '', createdAt: '', ...profile, id }))
		.sort((a, b) => a.createdAt.localeCompare(b.createdAt))

export const resolveActiveProfileId = (profiles, savedId) =>
	(profiles.find(({ id }) => id === savedId) ?? profiles[0])?.id ?? null

const getOwnProfileId = (card) => card.profileId ?? DEFAULT_PROFILE_ID

/** Cards of an unknown profile go to the first one, so they never become invisible */
export const filterCardsByProfile = (cards, profiles, profileId) => {
	if (!profileId) return []
	const knownIds = new Set(profiles.map(({ id }) => id))
	return cards.filter((card) => {
		const ownId = getOwnProfileId(card)
		return (knownIds.has(ownId) ? ownId : profiles[0]?.id) === profileId
	})
}

/** Strict match, unlike the filter above: only these cards may be deleted with the profile */
export const getCardsOwnedByProfile = (cards, profileId) => cards.filter((card) => getOwnProfileId(card) === profileId)

export const sessionStorageKey = (uid, profileId) =>
	profileId === DEFAULT_PROFILE_ID ? `processedCards_${uid}` : `processedCards_${uid}_${profileId}`
