<template>
	<article
		v-touch-hold:500.mouse="() => emit('hold')"
		class="card-item"
		:class="{ 'card-item--selectable': isSelecting, 'card-item--selected': isSelected }"
		@click="isSelecting && emit('toggle')"
	>
		<div
			class="card-item__level"
			:style="{ color: `var(--c-${levelState})` }"
			:aria-label="`Level ${card.level}`"
		>
			<q-circular-progress
				show-value
				:value="Math.min(card.level, 10) * 10"
				size="44px"
				:thickness="0.14"
				track-color="transparent"
				class="card-item__ring"
			>
				{{ card.level }}
			</q-circular-progress>
			<span
				class="card-item__due"
				:class="{ 'card-item__due--now': !timeLeft }"
			>
				{{ timeLeft ? formatTimeLeft(timeLeft) : 'now' }}
			</span>
		</div>

		<div class="card-item__text">
			<div class="card-item__word">{{ card.word }}</div>
			<div class="card-item__translate">{{ card.translate }}</div>
			<div
				v-if="card.example"
				class="card-item__example"
			>
				<span>{{ card.example }}</span>
				<SpeakButton
					:text="card.example"
					size="sm"
					@click.stop
				/>
			</div>
			<TopicTags :topics="getCardTopics(card)" />
		</div>

		<q-checkbox
			v-if="isSelecting"
			:model-value="isSelected"
			:aria-label="card.word"
			class="card-item__checkbox"
			@click.stop
			@update:model-value="emit('toggle')"
		/>
		<div
			v-else
			class="card-item__actions"
		>
			<SpeakButton :text="card.word" />
			<q-btn
				flat
				class="icon-btn"
				:icon="iconMore"
				aria-label="Card actions"
			>
				<q-menu
					anchor="bottom right"
					self="top right"
				>
					<q-list>
						<q-item
							:key="action.label"
							v-for="action in actions"
							v-close-popup
							clickable
							:class="action.class"
							@click="action.handler"
						>
							<q-item-section
								avatar
								class="menu-icon"
							>
								<q-icon :name="action.icon" />
							</q-item-section>
							<q-item-section>{{ action.label }}</q-item-section>
						</q-item>
					</q-list>
				</q-menu>
			</q-btn>
		</div>
	</article>
</template>

<script setup>
import { computed } from 'vue'
import { useCardDialogs } from '@/composables/useCardDialogs'
import { useCardsStore } from '@/stores/cards'
import SpeakButton from '@/components/SpeakButton/SpeakButton.vue'
import TopicTags from '@/components/TopicTags/TopicTags.vue'
import { getCardTopics } from '@/helpers/topics'
import { formatTimeLeft, getLevelState, getTimeUntilDue } from '@/helpers/cardSchedule'
import { iconDelete, iconEdit, iconMore, iconReset } from '@/common/icons'

const props = defineProps({
	card: { type: Object, required: true },
	isSelecting: Boolean,
	isSelected: Boolean
})
const emit = defineEmits(['hold', 'toggle'])

const { editCard, resetCard, deleteCard } = useCardDialogs()
const cardsStore = useCardsStore()

const levelState = computed(() => getLevelState(props.card.level))
const timeLeft = computed(() => getTimeUntilDue(props.card, cardsStore.now))

const actions = [
	{ label: 'Edit', icon: iconEdit, handler: () => editCard(props.card) },
	{ label: 'Reset progress', icon: iconReset, handler: () => resetCard(props.card.id) },
	{ label: 'Delete', icon: iconDelete, class: 'text-negative', handler: () => deleteCard(props.card.id) }
]
</script>

<style lang="scss" scoped>
.card-item {
	display: flex;
	align-items: flex-start;
	gap: 12px;
	padding: 14px 6px 14px 14px;
	overflow-wrap: anywhere;
	// A long press starts the selection of cards, not of the text
	user-select: none;
	-webkit-touch-callout: none;

	&--selectable {
		cursor: pointer;
	}

	&--selected {
		background: var(--c-inset);

		:deep(.topic-tags__tag) {
			background: var(--c-surface);
		}

		.card-item__ring {
			box-shadow: inset 0 0 0 3px var(--c-surface);
		}
	}

	& + & {
		border-top: 1px solid var(--c-line);
	}

	&__level {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		width: 44px;
	}

	&__ring {
		border-radius: 50%;
		box-shadow: inset 0 0 0 3px var(--c-inset);
		font-weight: 700;

		:deep(.q-circular-progress__text) {
			font-size: 15px;
		}
	}

	&__due {
		font-size: 12px;
		font-weight: 600;
		white-space: nowrap;

		&--now {
			color: var(--c-learn);
		}
	}

	&__text {
		flex: 1;
		min-width: 0;
		padding-top: 2px;
		line-height: 1.35;
	}

	&__word,
	&__translate,
	&__example span {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
	}

	&__word {
		font-size: 17px;
		font-weight: 600;
	}

	&__translate {
		color: var(--c-muted);
	}

	&__example {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-top: 8px;
		font-size: 14px;
	}

	&__actions {
		flex: none;
		display: flex;
	}
}
</style>
