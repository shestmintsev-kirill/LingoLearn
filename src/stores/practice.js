import { useSessionStorage } from '@vueuse/core'
import { defineStore } from 'pinia'

/**
 * Repeating cards without waiting until they are due. The answers change neither the cards nor the statistics.
 * Kept through a reload, otherwise the same screen would go on as a usual session and save the answers
 */
export const usePracticeStore = defineStore('practice', () => {
	/** Cards of this session and of the next ones */
	const cardIds = useSessionStorage('practiceCardIds', [])

	const start = (ids) => {
		cardIds.value = ids
	}
	const stop = () => {
		cardIds.value = []
	}

	return { cardIds, start, stop }
})
