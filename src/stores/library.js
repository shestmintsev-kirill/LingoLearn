import { defineStore } from 'pinia'
import { ref } from 'vue'

/** Filters of the cards list, kept while the user moves between tabs */
export const useLibraryStore = defineStore('library', () => {
	const cardState = ref('')
	const search = ref('')
	const sort = ref('none')

	const reset = () => {
		cardState.value = ''
		search.value = ''
		sort.value = 'none'
	}

	return { cardState, search, sort, reset }
})
