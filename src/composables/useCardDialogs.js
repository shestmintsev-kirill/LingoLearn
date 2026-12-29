import { useQuasar } from 'quasar'
import BulkImportDialog from '@/components/BulkImportDialog/BulkImportDialog.vue'
import CardDialog from '@/components/CardDialog/CardDialog.vue'
import { confirm } from '@/services/confirm'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'
import { useCardsStore } from '@/stores/cards'

/** What the user does with cards through a window or a question */
export const useCardDialogs = () => {
	const $q = useQuasar()
	const cardsStore = useCardsStore()

	const run = async (change, place, message) => {
		try {
			await change()
			if (message) snackBar.success(message)
		} catch (error) {
			reportError(error, place)
			snackBar.error('Something went wrong')
		}
	}

	const addCard = (topics = []) => $q.dialog({ component: CardDialog, componentProps: { newCardTopics: topics } })
	const editCard = (card) => $q.dialog({ component: CardDialog, componentProps: { card } })
	const importCards = () => $q.dialog({ component: BulkImportDialog })

	const deleteCard = async (id) => {
		const isConfirmed = await confirm({ title: 'Delete this card?', message: 'It will be gone for good.', ok: 'Delete' })
		if (isConfirmed) await run(() => cardsStore.deleteCard(id), 'cards.delete', 'Card removed')
	}
	const resetCard = async (id) => {
		const isConfirmed = await confirm({ title: 'Reset progress?', message: 'The card goes back to level 1.', ok: 'Reset', color: 'primary' })
		if (isConfirmed) await run(() => cardsStore.resetCard(id), 'cards.reset')
	}

	return { addCard, editCard, importCards, deleteCard, resetCard }
}
