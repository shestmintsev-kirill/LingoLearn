import { defineStore } from 'pinia'
import { ref } from 'vue'
import { ALL_TOPICS } from '@/helpers/topics'

/** Filters of the cards list, kept while the user moves between tabs */
export const useLibraryStore = defineStore('library', () => {
	const cardState = ref('')
	const search = ref('')
	const sort = ref('none')
	const topic = ref(ALL_TOPICS)

	const reset = () => {
		cardState.value = ''
		search.value = ''
		sort.value = 'none'
		topic.value = ALL_TOPICS
	}

	return { cardState, search, sort, topic, reset }
})
