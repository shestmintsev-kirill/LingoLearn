<template>
	<section class="overview surface">
		<div class="overview__head">
			<h2 class="overview__title">Your cards</h2>
			<span class="app-muted">{{ total }} total</span>
		</div>
		<div
			class="overview__bar"
			aria-hidden="true"
		>
			<span
				:key="widget.state"
				v-for="widget in widgets.filter(({ value }) => value)"
				:style="{ flexGrow: widget.value, background: `var(--c-${widget.state}-fill)` }"
			/>
		</div>
		<div class="overview__stats">
			<button
				:key="widget.state"
				v-for="widget in widgets"
				type="button"
				class="overview__stat"
				@click="emit('select', widget.count)"
			>
				<span class="overview__value">{{ widget.value }}</span>
				<span class="overview__label">
					<i :style="{ background: `var(--c-${widget.state}-fill)` }" />
					{{ widget.label }}
				</span>
			</button>
		</div>
	</section>
</template>

<script setup>
import { computed } from 'vue'
import { useCardsStore } from '@/stores/cards'
import common from '@/common'

const emit = defineEmits(['select'])

const cardsStore = useCardsStore()

const total = computed(() => cardsStore.getCards.length)
const widgets = computed(() => common.widgets.map((widget) => ({ ...widget, value: cardsStore[widget.count].length })))
</script>

<style lang="scss" scoped>
.overview {
	padding: 20px 20px 10px;

	&__head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}

	&__title {
		margin: 0;
		font-size: 18px;
		font-weight: 700;
		line-height: 1.3;
	}

	&__bar {
		display: flex;
		gap: 3px;
		height: 12px;
		margin: 14px 0 6px;
		border-radius: 6px;
		background: var(--c-inset);
		overflow: hidden;

		span {
			flex-basis: 4px;
			transition: flex-grow 0.3s ease-out;
		}
	}

	&__stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		margin: 0 -8px;
	}

	&__stat {
		padding: 10px 8px;
		border: 0;
		border-radius: 14px;
		background: none;
		color: inherit;
		text-align: left;
		cursor: pointer;

		&:active {
			background: var(--c-inset);
		}

		&:focus-visible {
			outline: 3px solid var(--q-primary);
		}
	}

	&__value {
		display: block;
		font-size: 24px;
		font-weight: 700;
		line-height: 1.2;
	}

	&__label {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--c-muted);
		font-size: 14px;

		i {
			flex: none;
			width: 8px;
			height: 8px;
			border-radius: 50%;
		}
	}
}
</style>
