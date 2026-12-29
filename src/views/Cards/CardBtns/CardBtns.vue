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
import { useCardDialogs } from '@/composables/useCardDialogs'
import { iconDelete, iconEdit, iconReset } from '@/common/icons'
import snackBar from '@/services/snackBar'

const props = defineProps({
	card: { type: Object, required: true },
	disable: { type: Boolean, default: false }
})

const { editCard, resetCard, deleteCard } = useCardDialogs()

const actions = [
	{ label: 'Edit', icon: iconEdit, handler: () => editCard(props.card).onOk(() => snackBar.success('Card saved')) },
	{ label: 'Reset progress', icon: iconReset, handler: () => resetCard(props.card.id) },
	{ label: 'Delete', icon: iconDelete, handler: () => deleteCard(props.card.id) }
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
