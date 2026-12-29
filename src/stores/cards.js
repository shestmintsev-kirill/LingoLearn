import { db } from '@/plugins/firebase'
import { userCardDoc, userCardsCollection } from '@/helpers/firestoreUser'
import { addDoc, deleteDoc, doc, updateDoc, writeBatch } from 'firebase/firestore'
import { defineStore, storeToRefs } from 'pinia'
import { useQuasar } from 'quasar'
import { computed, ref, watch } from 'vue'
import { useEventListener, useIntervalFn } from '@vueuse/core'
import { useAuthStore } from './auth'
import { useProfilesStore } from './profiles'
import AddingCardDialog from '@/components/CardDialog/CardDialog.vue'
import BulkImportDialog from '@/components/BulkImportDialog/BulkImportDialog.vue'
import { reportError } from '@/services/errorReport'
import $snackBar from '@/services/snackBar'
import helpers from '@/helpers'
import { subscribe } from '@/helpers/liveData'
import { applyWrite } from '@/helpers/offline'
import { getCardState, getNewProgress, isHardCard, orderForStudy } from '@/helpers/cardSchedule'
import { pickSessionCardIds } from '@/helpers/studySession'
import { filterCardsByProfile, getCardsOwnedByProfile, sessionStorageKey } from '@/helpers/profiles'

const BATCH_LIMIT = 500

export const useCardsStore = defineStore('cards', () => {
	const $q = useQuasar()
	const authStore = useAuthStore()
	const profilesStore = useProfilesStore()
	const { user } = storeToRefs(authStore)

	const getCardsRef = () => {
		const uid = user.value?.uid
		if (!uid) throw new Error('User is not authenticated')
		return userCardsCollection(uid)
	}

	const allCards = ref([])
	const cards = computed(() => getProfileCards(profilesStore.activeProfileId))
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
	const getCards = computed(() => cards.value)
	const cardsByState = computed(() => {
		const groups = { learn: [], known: [], learned: [] }
		cards.value.forEach((card) => groups[getCardState(card, now.value)].push(card))
		return groups
	})
	const getToLearnCards = computed(() => cardsByState.value.learn)
	/** Ids of the cards for a new session, null means all that are due */
	const pickSession = (limit, dueCards = getToLearnCards.value) => {
		const shuffled = helpers.shuffleArray([...dueCards]) // equally forgotten cards come in a random order
		return pickSessionCardIds(orderForStudy(shuffled, now.value), limit)
	}
	const getKnownCards = computed(() => cardsByState.value.known)
	const getLearnedCards = computed(() => cardsByState.value.learned)
	const getHardCards = computed(() => cards.value.filter(isHardCard).sort((a, b) => b.difficulty - a.difficulty || a.stability - b.stability))
	// getters

	// actions
	const addNewWord = async (form) => {
		const { word, translate, example = '', topics = [] } = form
		const card = { word, translate, example, date: new Date().toISOString(), level: 1, profileId: profilesStore.activeProfileId }
		if (topics.length) card.topics = topics
		await applyWrite(addDoc(getCardsRef(), card))
		$snackBar.success('Card added')
	}
	const bulkAddWords = async (words) => {
		if (!words.length) return

		const date = new Date().toISOString()
		const profileId = profilesStore.activeProfileId

		try {
			for (let i = 0; i < words.length; i += BATCH_LIMIT) {
				const batch = writeBatch(db)
				const chunk = words.slice(i, i + BATCH_LIMIT)

				chunk.forEach(({ word, translate, example = '', topics = [], progress = null }) => {
					const docRef = doc(getCardsRef())
					batch.set(docRef, { word, translate, example, ...(topics.length && { topics }), date, level: 1, ...progress, profileId })
				})

				await applyWrite(batch.commit())
			}

			$snackBar.success(`Added ${words.length} ${words.length === 1 ? 'card' : 'cards'}`)
		} catch (error) {
			reportError(error, 'cards.import')
			$snackBar.error('Something went wrong')
			throw error
		}
	}
	const deleteCard = async (cardId, withConfirm = false, afterRemovingCb = () => ({})) => {
		const removeHandler = async () => {
			try {
				await applyWrite(deleteDoc(userCardDoc(user.value.uid, cardId)))
				if (helpers.userLSStorageCards('get')) {
					const stored = helpers.userLSStorageCards('get')
					const { refreshCardsIds, secondStepCardsIds, sessionCardIds } = stored
					const updRefreshCards = refreshCardsIds.filter((card) => card.id !== cardId)
					const updSecondStepCards = secondStepCardsIds.filter((card) => card.id !== cardId)
					const updSessionCardIds = sessionCardIds.filter((id) => id !== cardId)
					helpers.userLSStorageCards('set', {
						...stored,
						refreshCardsIds: updRefreshCards,
						secondStepCardsIds: updSecondStepCards,
						sessionCardIds: updSessionCardIds
					})
				}
				$snackBar.success('Card removed')
			} catch (error) {
				reportError(error, 'cards.delete')
				$snackBar.error('Something went wrong')
			}
		}

		if (withConfirm) {
			$q.dialog({
				title: 'Delete this card?',
				message: 'It will be gone for good.',
				cancel: { flat: true, label: 'Cancel' },
				ok: { unelevated: true, color: 'negative', label: 'Delete' },
				persistent: true
			})
				.onOk(async () => {
					await removeHandler()
					afterRemovingCb()
				})
				.onCancel(() => {})
				.onDismiss(() => {})
		} else await removeHandler()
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
	const refreshCard = async (cardId) => {
		$q.dialog({
			title: 'Reset progress?',
			message: 'The card goes back to level 1.',
			cancel: { flat: true, label: 'Cancel' },
			ok: { unelevated: true, color: 'primary', label: 'Reset' },
			persistent: true
		})
			.onOk(async () => {
				await updateCard(cardId, getNewProgress())
			})
			.onCancel(() => {})
			.onDismiss(() => {})
	}
	const showAddingCardDialog = (card = null, updateCallBack = () => ({}), topics = []) => {
		$q.dialog({
			component: AddingCardDialog,
			componentProps: {
				card,
				updateCallBack,
				newCardTopics: topics
			}
		})
	}
	const showBulkImportDialog = () => {
		$q.dialog({
			component: BulkImportDialog
		})
	}
	// actions

	return {
		updateCard,
		updateCards,
		addNewWord,
		bulkAddWords,
		showAddingCardDialog,
		showBulkImportDialog,
		deleteCard,
		refreshCard,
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
		cards,
		allCards,
		getProfileCards,
		deleteProfile
	}
})
