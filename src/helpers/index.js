import { useAuthStore } from '@/stores/auth'
import { useProfilesStore } from '@/stores/profiles'
import { sessionStorageKey } from '@/helpers/profiles'

export default {
	shuffleArray(array) {
		for (let i = array.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1))
			;[array[i], array[j]] = [array[j], array[i]]
		}
		return array
	},

	userLSStorageCards(action, payload) {
		const authStore = useAuthStore()
		const uid = authStore.user?.uid
		const { activeProfileId } = useProfilesStore()
		if (!uid || !activeProfileId) return null

		const key = sessionStorageKey(uid, activeProfileId)
		if (action === 'get') {
			const stored = JSON.parse(localStorage[key] ?? 'null')
			if (!stored) return null
			return {
				refreshCardsIds: stored.refreshCardsIds ?? [],
				secondStepCardsIds: stored.secondStepCardsIds ?? [],
				sessionCardIds: stored.sessionCardIds ?? [],
				mistakeIds: stored.mistakeIds ?? [],
				topic: stored.topic ?? ''
			}
		}
		if (action === 'set' && payload) {
			localStorage[key] = JSON.stringify({
				refreshCardsIds: payload.refreshCardsIds ?? [],
				secondStepCardsIds: payload.secondStepCardsIds ?? [],
				sessionCardIds: payload.sessionCardIds ?? [],
				mistakeIds: payload.mistakeIds ?? [],
				topic: payload.topic ?? ''
			})
		}
		if (action === 'delete') localStorage.removeItem(key)
	}
}
