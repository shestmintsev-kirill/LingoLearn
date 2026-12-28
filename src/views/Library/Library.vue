<template>
	<div class="app-page library">
		<header class="library__header">
			<div class="library__heading">
				<h1 class="app-title">Cards</h1>
				<div class="app-muted ellipsis">{{ profilesStore.activeProfile?.name }}</div>
			</div>
			<q-btn
				flat
				class="icon-btn icon-btn--tinted"
				:icon="iconImport"
				aria-label="Import cards"
				@click="cardsStore.showBulkImportDialog()"
			/>
			<q-btn
				flat
				class="icon-btn icon-btn--tinted"
				:icon="iconAdd"
				aria-label="Add card"
				@click="cardsStore.showAddingCardDialog()"
			/>
		</header>

		<q-input
			v-model="libraryStore.search"
			outlined
			dense
			clearable
			debounce="250"
			type="search"
			autocapitalize="off"
			placeholder="Search word or translation"
			aria-label="Search word or translation"
			class="library__search"
			@clear="libraryStore.search = ''"
		>
			<template v-slot:prepend>
				<q-icon :name="iconSearch" />
			</template>
		</q-input>

		<q-btn-toggle
			v-model="libraryStore.cardState"
			class="segmented"
			spread
			unelevated
			:ripple="false"
			:options="common.cardStates"
		/>

		<div class="library__meta">
			<span class="app-muted">{{ cardsList.length }} {{ cardsList.length === 1 ? 'card' : 'cards' }}</span>
			<q-btn
				flat
				dense
				class="library__sort"
				:icon="iconSort"
				:label="sortLabel"
			>
				<q-menu
					anchor="bottom right"
					self="top right"
				>
					<q-list>
						<q-item
							:key="option.value"
							v-for="option in sortOptions"
							v-close-popup
							clickable
							:active="option.value === libraryStore.sort"
							@click="libraryStore.sort = option.value"
						>
							<q-item-section>{{ option.label }}</q-item-section>
						</q-item>
					</q-list>
				</q-menu>
			</q-btn>
		</div>

		<div
			v-if="cardsList.length"
			class="surface library__list"
		>
			<CardItem
				:key="card.id"
				v-for="card in shownCards"
				:card="card"
			/>
			<!-- A new key makes the observer fire again when the loaded part still fits the screen -->
			<div
				:key="`more-${shownCount}`"
				v-if="shownCards.length < cardsList.length"
				v-intersection="loadMore"
				class="library__more"
			>
				<q-spinner-dots
					color="primary"
					size="32px"
				/>
			</div>
		</div>
		<div
			v-else
			class="library__empty"
		>
			<p class="app-muted">{{ cardsStore.getCards.length ? 'No cards match these filters.' : 'No cards in this profile yet.' }}</p>
			<q-btn
				v-if="cardsStore.getCards.length"
				flat
				color="primary"
				label="Clear filters"
				@click="libraryStore.reset()"
			/>
			<q-btn
				v-else
				unelevated
				color="primary"
				class="btn-large q-px-lg"
				label="Add card"
				@click="cardsStore.showAddingCardDialog()"
			/>
		</div>
	</div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useCardsStore } from '@/stores/cards'
import { useLibraryStore } from '@/stores/library'
import { useProfilesStore } from '@/stores/profiles'
import common from '@/common'
import { iconAdd, iconImport, iconSearch, iconSort } from '@/common/icons'
import CardItem from './CardItem/CardItem.vue'

const PAGE_SIZE = 25

const sortOptions = [
	{ label: 'Default order', value: 'none' },
	{ label: 'Lowest level first', value: 'asc' },
	{ label: 'Highest level first', value: 'desc' }
]

const cardsStore = useCardsStore()
const libraryStore = useLibraryStore()
const profilesStore = useProfilesStore()

const shownCount = ref(PAGE_SIZE)

const sortLabel = computed(() => (libraryStore.sort === 'none' ? 'Sort' : sortOptions.find(({ value }) => value === libraryStore.sort).label))

const cardsList = computed(() => {
	const query = (libraryStore.search ?? '').trim().toLowerCase()
	const cards = cardsStore[libraryStore.cardState || 'getCards'].filter(
		({ word, translate }) => `${word ?? ''}\n${translate ?? ''}`.toLowerCase().includes(query)
	)
	if (libraryStore.sort === 'asc') cards.sort((a, b) => a.level - b.level)
	if (libraryStore.sort === 'desc') cards.sort((a, b) => b.level - a.level)
	return cards
})

const shownCards = computed(() => cardsList.value.slice(0, shownCount.value))

watch(
	() => [libraryStore.search, libraryStore.cardState, libraryStore.sort],
	() => {
		shownCount.value = PAGE_SIZE
	}
)

const loadMore = ({ isIntersecting }) => {
	if (isIntersecting) shownCount.value += PAGE_SIZE
}
</script>

<style lang="scss" scoped>
.library {
	&__header {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 14px;
	}

	&__heading {
		flex: 1;
		min-width: 0;
	}

	&__search {
		margin-bottom: 10px;

		:deep(.q-field__control),
		:deep(.q-field__marginal) {
			height: 48px;
		}
	}

	&__meta {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 44px;
		margin: 6px 4px;
		font-size: 14px;
	}

	&__sort {
		min-height: 40px;
		padding: 0 8px;
		color: var(--q-primary);
		font-size: 14px;
	}

	&__list {
		overflow: hidden;
	}

	&__more {
		display: flex;
		justify-content: center;
		padding: 12px;
	}

	&__empty {
		padding: 32px 16px;
		text-align: center;

		p {
			margin-bottom: 12px;
		}
	}
}
</style>
