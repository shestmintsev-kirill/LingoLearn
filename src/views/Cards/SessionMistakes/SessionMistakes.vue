<template>
	<section class="mistakes surface">
		<h2 class="mistakes__title">Look through again: {{ cards.length }}</h2>
		<ul class="mistakes__list">
			<li
				:key="card.id"
				v-for="card in cards"
				class="mistakes__card"
			>
				<div class="mistakes__text">
					<div class="mistakes__word">{{ card.word }}</div>
					<div class="app-muted">{{ card.translate }}</div>
				</div>
				<SpeakButton :text="card.word" />
			</li>
		</ul>
	</section>
</template>

<script setup>
import SpeakButton from '@/components/SpeakButton/SpeakButton.vue'

defineProps({ cards: { type: Array, required: true } })
</script>

<style lang="scss" scoped>
.mistakes {
	width: 100%;
	margin-top: 8px;
	padding: 16px 8px 6px 16px;
	text-align: left;

	&__title {
		margin: 0 0 4px;
		font-size: 16px;
		font-weight: 700;
		line-height: 1.3;
	}

	&__list {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	&__card {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 0;

		& + & {
			border-top: 1px solid var(--c-line);
		}
	}

	&__text {
		flex: 1;
		min-width: 0;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}

	&__word {
		font-size: 17px;
		font-weight: 600;
	}
}
</style>
