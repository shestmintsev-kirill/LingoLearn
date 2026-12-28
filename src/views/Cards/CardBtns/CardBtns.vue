<template>
	<div class="card-btns">
		<q-btn
			:key="action.label"
			v-for="action in actions"
			flat
			class="icon-btn icon-btn--tinted"
			:icon="action.icon"
			:aria-label="action.label"
			:disable="disable"
			@click="action.handler"
		/>
	</div>
</template>

<script setup>
import { useCardsStore } from '@/stores/cards'
import { iconDelete, iconEdit, iconReset } from '@/common/icons'

const emit = defineEmits(['editAction', 'deleteAction'])
const props = defineProps({
	card: { type: Object, default: () => ({}) },
	disable: { type: Boolean, default: false }
})

const cardsStore = useCardsStore()

const deleteHandler = () => {
	// By the time the callback runs, props.card is already the next card
	const { id } = props.card
	cardsStore.deleteCard(id, true, () => emit('deleteAction', id))
}

const actions = [
	{
		label: 'Edit',
		icon: iconEdit,
		handler: () => cardsStore.showAddingCardDialog(props.card, (updated) => emit('editAction', updated))
	},
	{ label: 'Reset progress', icon: iconReset, handler: () => cardsStore.refreshCard(props.card.id) },
	{ label: 'Delete', icon: iconDelete, handler: deleteHandler }
]
</script>

<style lang="scss" scoped>
.card-btns {
	flex: none;
	display: flex;
	justify-content: center;
	gap: 16px;
}
</style>
