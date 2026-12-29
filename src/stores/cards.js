import { db } from '@/plugins/firebase'
import { userCardDoc, userCardsCollection } from '@/helpers/firestoreUser'
import { addDoc, deleteDoc, doc, updateDoc, writeBatch } from 'firebase/firestore'
import { defineStore, storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useEventListener, useIntervalFn } from '@vueuse/core'
import { useAuthStore } from './auth'
import { useProfilesStore } from './profiles'
import $snackBar from '@/services/snackBar'
import { removeFromSession } from '@/helpers/savedSession'
import { shuffleArray } from '@/helpers/shuffle'
import { subscribe } from '@/helpers/liveData'
import { applyWrite } from '@/helpers/offline'
import { getCardState, getNewProgress, isHardCard, orderForStudy } from '@/helpers/cardSchedule'
import { pickSessionCardIds } from '@/helpers/studySession'
import { filterCardsByProfile, getCardsOwnedByProfile, sessionStorageKey } from '@/helpers/profiles'

const BATCH_LIMIT = 500

export const useCardsStore = defineStore('cards', () => {
	const authStore = useAuthStore()
	const profilesStore = useProfilesStore()
	const { user } = storeToRefs(authStore)

	const getCardsRef = () => {
		const uid = user.value?.uid
		if (!uid) throw new Error('User is not authenticated')
		return userCardsCollection(uid)
	}

	const allCards = ref([])
	const getCards = computed(() => getProfileCards(profilesStore.activeProfileId))
	const isLoaded = ref(false)
	/** There is nothing to show: an error came before the first cards */
	const isLoadFailed = ref(false)
	let unsubscribeCards = null

	// Cards become due as time passes, and an installed app may stay open for days
	const now = ref(new Date())
	const updateNow = () => {
		now.value = new Date()
	}
	useIntervalFn(updateNow, 60 * 1000)
	useEventListener(document, 'visibilitychange', updateNow)

	const getProfileCards = (profileId) => filterCardsByProfile(allCards.value, profilesStore.profiles, profileId)

	const bindCardsCollection = (uid) => {
		unsubscribeCards?.()
		unsubscribeCards = null
		allCards.value = []
		isLoaded.value = false
		isLoadFailed.value = false

		if (!uid) return

		let isErrorShown = false
		unsubscribeCards = subscribe(
			userCardsCollection(uid),
			(snapshot) => {
				allCards.value = snapshot.docs.map((docSnap) => ({
					id: docSnap.id,
					...docSnap.data()
				}))
				isLoaded.value = true
				isLoadFailed.value = false
				if (!snapshot.metadata.fromCache) isErrorShown = false
			},
			() => {
				// Not "loaded": the account would look empty
				isLoadFailed.value = !isLoaded.value
				if (isLoaded.value && !isErrorShown) $snackBar.warning('Cards are not syncing, trying again')
				isErrorShown = true
			}
		)
	}
	const reloadCards = () => bindCardsCollection(user.value?.uid)

	watch(
		() => user.value?.uid,
		(uid) => bindCardsCollection(uid),
		{ immediate: true }
	)

	// getters
	const cardsByState = computed(() => {
		const groups = { learn: [], known: [], learned: [] }
		getCards.value.forEach((card) => groups[getCardState(card, now.value)].push(card))
		return groups
	})
	const getToLearnCards = computed(() => cardsByState.value.learn)
	/** Ids of the cards for a new session, null means all that are due */
	const pickSession = (limit, dueCards = getToLearnCards.value) => {
		const shuffled = shuffleArray([...dueCards]) // equally forgotten cards come in a random order
		return pickSessionCardIds(orderForStudy(shuffled, now.value), limit)
	}
	const getKnownCards = computed(() => cardsByState.value.known)
	const getLearnedCards = computed(() => cardsByState.value.learned)
	const getHardCards = computed(() => getCards.value.filter(isHardCard).sort((a, b) => b.difficulty - a.difficulty || a.stability - b.stability))
	// getters

	// actions
	const addNewWord = async (form) => {
		const { word, translate, example = '', topics = [] } = form
		const card = { word, translate, example, date: new Date().toISOString(), level: 1, profileId: profilesStore.activeProfileId }
		if (topics.length) card.topics = topics
		await applyWrite(addDoc(getCardsRef(), card))
	}
	const bulkAddWords = async (words) => {
		if (!words.length) return

		const date = new Date().toISOString()
		const profileId = profilesStore.activeProfileId

		for (let i = 0; i < words.length; i += BATCH_LIMIT) {
			const batch = writeBatch(db)
			words.slice(i, i + BATCH_LIMIT).forEach(({ word, translate, example = '', topics = [], progress = null }) => {
				const docRef = doc(getCardsRef())
				batch.set(docRef, { word, translate, example, ...(topics.length && { topics }), date, level: 1, ...progress, profileId })
			})
			await applyWrite(batch.commit())
		}
	}
	const deleteCard = async (cardId) => {
		await applyWrite(deleteDoc(userCardDoc(user.value.uid, cardId)))
		removeFromSession(cardId)
	}
	const deleteProfile = async (profileId) => {
		const { uid } = user.value
		const ownedCards = getCardsOwnedByProfile(allCards.value, profileId)

		for (let i = 0; i < ownedCards.length; i += BATCH_LIMIT) {
			const batch = writeBatch(db)
			ownedCards.slice(i, i + BATCH_LIMIT).forEach(({ id }) => batch.delete(userCardDoc(uid, id)))
			await applyWrite(batch.commit())
		}
		await profilesStore.removeProfile(profileId)
		localStorage.removeItem(sessionStorageKey(uid, profileId))
	}
	const updateCard = (cardId, body) => applyWrite(updateDoc(userCardDoc(user.value.uid, cardId), body))
	/** [{ id, body }], saved together */
	const updateCards = async (changes) => {
		for (let i = 0; i < changes.length; i += BATCH_LIMIT) {
			const batch = writeBatch(db)
			changes.slice(i, i + BATCH_LIMIT).forEach(({ id, body }) => batch.update(userCardDoc(user.value.uid, id), body))
			await applyWrite(batch.commit())
		}
	}
	/** Back to level 1 */
	const resetCard = (cardId) => updateCard(cardId, getNewProgress())
	// actions

	return {
		updateCard,
		updateCards,
		addNewWord,
		bulkAddWords,
		deleteCard,
		resetCard,
		isLoaded,
		isLoadFailed,
		reloadCards,
		pickSession,
		now,
		getCards,
		getLearnedCards,
		getKnownCards,
		getHardCards,
		getToLearnCards,
		allCards,
		getProfileCards,
		deleteProfile
	}
})
