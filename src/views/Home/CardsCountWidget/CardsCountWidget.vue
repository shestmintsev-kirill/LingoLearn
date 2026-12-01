<template>
	<q-card
		bordered
		clickable
		v-ripple
		class="bg-grey-1 shadow-2 cards-count-widget"
		@click="emit('click')"
	>
		<q-card-section>
			<div
				class="text-h5 flex justify-center"
				:class="color"
			>
				{{ count }}
			</div>
		</q-card-section>

		<q-separator inset />

		<q-card-section class="flex justify-center items-center column cards-count-widget__footer">
			<span :class="color">{{ label }}</span>
			<div class="row items-center q-mt-xs text-grey-6 text-caption">
				<span>View</span>
				<q-icon
					name="chevron_right"
					size="xs"
				/>
			</div>
		</q-card-section>
	</q-card>
</template>

<script setup>
defineProps({
	count: { type: Number, default: 0, required: true },
	label: { type: String, default: '', required: true },
	color: { type: String, default: 'primary', required: false }
})

const emit = defineEmits(['click'])
</script>

<style lang="scss" scoped>
.cards-count-widget {
	cursor: pointer;
}

.cards-count-widget__footer {
	padding-top: 8px;
	padding-bottom: 12px;
}
</style>