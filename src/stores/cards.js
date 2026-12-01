import { db } from '@/plugins/firebase'
import { userCardDoc, userCardsCollection } from '@/helpers/firestoreUser'
import { addDoc, deleteDoc, doc, getDoc, onSnapshot, updateDoc, writeBatch } from 'firebase/firestore'
import { defineStore, storeToRefs } from 'pinia'
import { useQuasar } from 'quasar'
import { computed, ref, watch } from 'vue'
import { useAuthStore } from './auth'
import AddingCardDialog from '@/components/CardDialog/CardDialog.vue'
import BulkImportDialog from '@/components/BulkImportDialog/BulkImportDialog.vue'
import $snackBar from '@/services/snackBar'
import helpers from '@/helpers'

// const rules = []
// for (let index = 1; index <= 50; index++) {
// 	console.log((index - 1) * 2)
// 	rules.push({ level: index, interval: 1 })
// }
// console.log(rules)

const rulesByLevel = [
	{ level: 1, interval: 0 },
	{ level: 2, interval: 1 },
	{ level: 3, interval: 2 },
	{ level: 4, interval: 3 },
	{ level: 5, interval: 5 },
	{ level: 6, interval: 7 },
	{ level: 7, interval: 10 },
	{ level: 8, interval: 15 },
	{ level: 9, interval: 20 },
	{ level: 10, interval: 25 }
]

const calculateIntervals = (card) => {
	const lvl = +card.level
	const realInterval = helpers.getDateTimeBetween(card.date, new Date())
	const intervalForLevel = rulesByLevel.find((rule) => rule.level === lvl) || { interval: (lvl - 10) * 20 }
	return { lvl, realInterval, intervalForLevel }
}

const levelLines = {
	toLearn: 1,
	known: 5,
	learned: 10
}

export const useCardsStore = defineStore('cards', () => {
	const $q = useQuasar()
	const authStore = useAuthStore()
	const { user } = storeToRefs(authStore)

	const getCardsRef = () => {
		const uid = user.value?.uid
		if (!uid) throw new Error('User is not authenticated')
		return userCardsCollection(uid)
	}

	const cards = ref([])
	let unsubscribeCards = null

	const bindCardsCollection = (uid) => {
		unsubscribeCards?.()
		unsubscribeCards = null
		cards.value = []

		if (!uid) return

		unsubscribeCards = onSnapshot(
			userCardsCollection(uid),
			(snapshot) => {
				cards.value = snapshot.docs.map((docSnap) => ({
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
		await addDoc(getCardsRef(), { word, translate, example, date: new Date().toISOString(), level: 1 })
		$snackBar.success('Card added')
	}
	const bulkAddWords = async (words) => {
		if (!words.length) return

		const BATCH_LIMIT = 500
		const date = new Date().toISOString()

		try {
			for (let i = 0; i < words.length; i += BATCH_LIMIT) {
				const batch = writeBatch(db)
				const chunk = words.slice(i, i + BATCH_LIMIT)

				chunk.forEach(({ word, translate, example = '' }) => {
					const docRef = doc(getCardsRef())
					batch.set(docRef, { word, translate, example, date, level: 1 })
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
					const { refreshCardsIds, secondStepCardsIds } = helpers.userLSStorageCards('get')
					const updRefreshCards = refreshCardsIds.filter((card) => card.id !== cardId)
					const updSecondStepCards = secondStepCardsIds.filter((card) => card.id !== cardId)
					helpers.userLSStorageCards('set', { refreshCardsIds: updRefreshCards, secondStepCardsIds: updSecondStepCards })
				}
				$snackBar.success('Card removed')
			} catch (error) {
				console.warn(error)
				$snackBar.error('Something went wrong')
			}
		}

		if (withConfirm) {
			$q.dialog({
				title: 'Confirm',
				message: 'Are you sure to delete this card?',
				cancel: true,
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
	const updateCard = async (cardId, body) => {
		const cardRef = userCardDoc(user.value.uid, cardId)
		await updateDoc(cardRef, body)

		if (!helpers.userLSStorageCards('get')) return

		const docSnap = await getDoc(cardRef)
		const { refreshCardsIds, secondStepCardsIds } = helpers.userLSStorageCards('get')

		const updFn = (card) => {
			if (card.id === cardId) return { ...docSnap.data(), id: cardId }
			return card
		}
		const updRefreshCards = refreshCardsIds.map(updFn)
		const updSecondStepCards = secondStepCardsIds.map(updFn)
		helpers.userLSStorageCards('set', { refreshCardsIds: updRefreshCards, secondStepCardsIds: updSecondStepCards })
	}
	const refreshCard = async (cardId) => {
		$q.dialog({
			title: 'Confirm',
			message: 'Are you sure to refresh this card?',
			cancel: true,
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
		getCardsRef
	}
})
