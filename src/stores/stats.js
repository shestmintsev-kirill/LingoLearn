import { increment, setDoc } from 'firebase/firestore'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { getStatsYear, getStreak, getWeek, sumDays } from '@/helpers/activity'
import { getDayKey } from '@/helpers/cardSchedule'
import { userStatsCollection, userStatsDoc } from '@/helpers/firestoreUser'
import { subscribe } from '@/helpers/liveData'
import { applyWrite } from '@/helpers/offline'
import { reportError } from '@/services/errorReport'
import { useAuthStore } from './auth'
import { useCardsStore } from './cards'
import { useProfilesStore } from './profiles'

/** How many cards were learned every day, one document a year */
export const useStatsStore = defineStore('stats', () => {
	const authStore = useAuthStore()
	const cardsStore = useCardsStore()
	const profilesStore = useProfilesStore()

	const years = ref([])
	let unsubscribe = null

	watch(
		() => authStore.user?.uid,
		(uid) => {
			unsubscribe?.()
			unsubscribe = null
			years.value = []
			if (!uid) return
			unsubscribe = subscribe(userStatsCollection(uid), (snapshot) => {
				years.value = snapshot.docs.map((year) => year.data())
			})
		},
		{ immediate: true }
	)

	const days = computed(() => sumDays(years.value))
	const streak = computed(() => getStreak(days.value, cardsStore.now))
	const week = computed(() => getWeek(days.value, cardsStore.now))

	/** Adds, so the counts of several devices come together. A failure must not get in the way of learning */
	const save = async ({ day, profileId, hasMistake }, sign) => {
		const counts = { done: increment(sign), ...(hasMistake && { mistakes: increment(sign) }) }
		try {
			await applyWrite(setDoc(userStatsDoc(authStore.user.uid, getStatsYear(day)), { days: { [day]: { [profileId]: counts } } }, { merge: true }))
		} catch (error) {
			reportError(error, 'stats.save')
		}
	}

	/** Counts a learned card and returns the record for undoing it */
	const addLearned = ({ hasMistake = false } = {}) => {
		const record = { day: getDayKey(new Date()), profileId: profilesStore.activeProfileId, hasMistake }
		save(record, 1)
		return record
	}
	const undoLearned = (record) => save(record, -1)

	return { streak, week, addLearned, undoLearned }
})
