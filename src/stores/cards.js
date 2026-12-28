import { db } from '@/plugins/firebase'
import { userCardDoc, userCardsCollection } from '@/helpers/firestoreUser'
import { addDoc, deleteDoc, doc, getDoc, onSnapshot, updateDoc, writeBatch } from 'firebase/firestore'
import { defineStore, storeToRefs } from 'pinia'
import { useQuasar } from 'quasar'
import { computed, ref, watch } from 'vue'
import { useAuthStore } from './auth'
import { useProfilesStore } from './profiles'
import AddingCardDialog from '@/components/CardDialog/CardDialog.vue'
import BulkImportDialog from '@/components/BulkImportDialog/BulkImportDialog.vue'
import $snackBar from '@/services/snackBar'
import helpers from '@/helpers'
import { calculateIntervals, levelLines } from '@/helpers/cardIntervals'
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
	let unsubscribeCards = null

	const getProfileCards = (profileId) => filterCardsByProfile(allCards.value, profilesStore.profiles, profileId)

	const bindCardsCollection = (uid) => {
		unsubscribeCards?.()
		unsubscribeCards = null
		allCards.value = []

		if (!uid) return

		unsubscribeCards = onSnapshot(
			userCardsCollection(uid),
			(snapshot) => {
				allCards.value = snapshot.docs.map((docSnap) => ({
					id: docSnap.id,
					...docSnap.data()
				}))
			},
			(error) => {
				console.warn(error)
				$snackBar.error('Failed to load cards')
			}
		)
	}

	watch(
		() => user.value?.uid,
		(uid) => bindCardsCollection(uid),
		{ immediate: true }
	)

	// getters
	const sourceCards = computed(() => cards.value)
	const getCards = computed(() => sourceCards.value)

	const getToLearnCards = computed(() =>
		sourceCards.value.filter((card) => {
			const { lvl, realInterval, intervalForLevel } = calculateIntervals(card)
			const toLearnCondition = realInterval.days >= intervalForLevel.interval || lvl === levelLines.toLearn
			if (toLearnCondition) return true
			return false
		})
	)
	const getKnownCards = computed(() =>
		sourceCards.value.filter((card) => {
			const { lvl, realInterval, intervalForLevel } = calculateIntervals(card)
			const knownCondition = lvl > levelLines.toLearn && lvl <= levelLines.known && realInterval.days < intervalForLevel.interval
			if (knownCondition) return true
			return false
		})
	)
	const getLearnedCards = computed(() =>
		sourceCards.value.filter((card) => {
			const { lvl, realInterval, intervalForLevel } = calculateIntervals(card)
			const learnedCondition = lvl > levelLines.known && realInterval.days < intervalForLevel.interval
			if (learnedCondition) return true
			return false
		})
	)
	// getters

	// actions
	const addNewWord = async (form) => {
		const { word, translate, example = '' } = form
		await addDoc(getCardsRef(), { word, translate, example, date: new Date().toISOString(), level: 1, profileId: profilesStore.activeProfileId })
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

				chunk.forEach(({ word, translate, example = '' }) => {
					const docRef = doc(getCardsRef())
					batch.set(docRef, { word, translate, example, date, level: 1, profileId })
				})

				await batch.commit()
			}

			$snackBar.success(`Added ${words.length} cards`)
		} catch (error) {
			console.warn(error)
			$snackBar.error('Something went wrong')
			throw error
		}
	}
	const deleteCard = async (cardId, withConfirm = false, afterRemovingCb = () => ({})) => {
		const removeHandler = async () => {
			try {
				await deleteDoc(userCardDoc(user.value.uid, cardId))
				if (helpers.userLSStorageCards('get')) {
					const {
						refreshCardsIds = [],
						secondStepCardsIds = [],
						sessionCardIds = []
					} = helpers.userLSStorageCards('get')
					const updRefreshCards = refreshCardsIds.filter((card) => card.id !== cardId)
					const updSecondStepCards = secondStepCardsIds.filter((card) => card.id !== cardId)
					const updSessionCardIds = sessionCardIds.filter((id) => id !== cardId)
					helpers.userLSStorageCards('set', {
						refreshCardsIds: updRefreshCards,
						secondStepCardsIds: updSecondStepCards,
						sessionCardIds: updSessionCardIds
					})
				}
				$snackBar.success('Card removed')
			} catch (error) {
				console.warn(error)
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
			await batch.commit()
		}
		await profilesStore.removeProfile(profileId)
		localStorage.removeItem(sessionStorageKey(uid, profileId))
	}
	const updateCard = async (cardId, body) => {
		const cardRef = userCardDoc(user.value.uid, cardId)
		await updateDoc(cardRef, body)

		if (!helpers.userLSStorageCards('get')) return

		const docSnap = await getDoc(cardRef)
		const stored = helpers.userLSStorageCards('get')
		// The session could be finished while the server was answering
		if (!stored) return
		const { refreshCardsIds, secondStepCardsIds, sessionCardIds } = stored

		const updFn = (card) => {
			if (card.id === cardId) return { ...docSnap.data(), id: cardId }
			return card
		}
		const updRefreshCards = refreshCardsIds.map(updFn)
		const updSecondStepCards = secondStepCardsIds.map(updFn)
		helpers.userLSStorageCards('set', {
			refreshCardsIds: updRefreshCards,
			secondStepCardsIds: updSecondStepCards,
			sessionCardIds
		})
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
				await updateCard(cardId, {
					level: 1,
					date: new Date().toISOString()
				})
			})
			.onCancel(() => {})
			.onDismiss(() => {})
	}
	const showAddingCardDialog = (card = null, updateCallBack = () => ({})) => {
		$q.dialog({
			component: AddingCardDialog,
			componentProps: {
				card,
				updateCallBack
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
		addNewWord,
		bulkAddWords,
		showAddingCardDialog,
		showBulkImportDialog,
		deleteCard,
		refreshCard,
		calculateIntervals,
		getCards,
		getLearnedCards,
		getKnownCards,
		getToLearnCards,
		cards,
		allCards,
		getProfileCards,
		deleteProfile,
		getCardsRef
	}
})
