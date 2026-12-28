<template>
	<div class="row justify-center q-gutter-md q-mt-sm q-pb-xs">
		<q-btn
			round
			size="lg"
			color="green-5"
			icon="edit"
			@click="cardsStore.showAddingCardDialog(card, (updated) => emit('editAction', updated))"
		/>
		<q-btn
			round
			size="lg"
			color="orange-5"
			icon="restart_alt"
			@click="cardsStore.refreshCard(card.id)"
		/>
		<q-btn
			round
			size="lg"
			color="red-5"
			icon="delete"
			@click="deleteHandler"
		/>
	</div>
</template>

<script setup>
import { useCardsStore } from '@/stores/cards'

const emit = defineEmits(['editAction', 'deleteAction'])
const props = defineProps({
	card: { type: Object, default: () => ({}) }
})

const cardsStore = useCardsStore()

const deleteHandler = () => {
	// By the time the callback runs, props.card is already the next card
	const { id } = props.card
	cardsStore.deleteCard(id, true, () => emit('deleteAction', id))
}
</script>