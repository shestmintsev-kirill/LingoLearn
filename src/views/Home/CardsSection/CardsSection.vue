<template>
	<div class="cards-section full-width">
		<div class="cards-toolbar row no-wrap items-center q-gutter-x-xs justify-center">
			<q-btn-dropdown
				:model-value="cardsShow"
				persistent
				color="white"
				unelevated
				no-caps
				:label="cardsToolbarLabel"
				class="cards-toolbar__toggle col text-grey-8"
				@update:model-value="updateShowCardsTrigger"
			/>
			<q-btn
				v-if="cardsShow"
				flat
				round
				dense
				color="grey-8"
				icon="tune"
				aria-label="Filters"
				@click="filtersSheetRef?.show?.()"
			>
				<q-badge
					v-if="filtersActive"
					color="secondary"
					floating
					rounded
				/>
			</q-btn>
			<q-btn
				round
				dense
				color="primary"
				icon="upload"
				@click="cardsStore.showBulkImportDialog()"
			/>
			<q-btn
				round
				dense
				color="primary"
				icon="add"
				@click="cardsStore.showAddingCardDialog()"
			/>
		</div>

		<div
			v-if="cardsShow && filtersActive"
			class="filters-summary text-caption text-grey-7 q-mt-xs text-center cursor-pointer"
			role="button"
			tabindex="0"
			@click="filtersSheetRef?.show?.()"
			@keydown.enter.prevent="filtersSheetRef?.show?.()"
		>
			{{ filtersSummary }}
		</div>

		<CardsFiltersSheet
			ref="filtersSheetRef"
			:card-state="cardState"
			:lvl-sort="lvlSortValue"
			:search="searchInput"
			@update:card-state="(value) => emits('cardsStateUpdate', value)"
			@update:lvl-sort="(value) => (lvlSortValue = value)"
			@update:search="onSearchInput"
		/>

		<transition name="scale">
			<div
				v-if="cardsShow && cardsList.length"
				class="list-wrapper full-width q-mt-sm"
			>
				<q-list
					bordered
					class="rounded-borders full-width cards-list"
				>
					<CardItem
						:key="card.id"
						v-for="card in shownCardsList"
						v-intersection="onIntersection"
						:data-id="card.id"
						:card="card"
						@deleteAction="deleteHandler"
						@updateAction="resetCardsList"
					/>
					<div
						v-if="shownCardsList.length < cardsList.length"
						class="row justify-center q-py-sm"
					>
						<q-spinner-dots
							color="primary"
							size="32px"
						/>
					</div>
				</q-list>
			</div>
			<div
				v-else-if="cardsShow && !cardsList.length"
				class="text-body2 text-grey-7 q-mt-md text-center"
			>
				Cards weren't found
			</div>
		</transition>
	</div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useCardsStore } from '@/stores/cards'
import CardItem from '../CardItem/CardItem.vue'
import CardsFiltersSheet from '@/components/CardsFiltersSheet/CardsFiltersSheet.vue'

const emits = defineEmits(['cardsShowUpdate', 'cardsStateUpdate'])
const props = defineProps({
	cardsShow: { type: Boolean, default: false },
	cardState: { type: Object, default: () => ({ label: 'All', value: '' }) }
})

const cardsStore = useCardsStore()
const filtersSheetRef = ref(null)
const searchValue = ref('')
const searchInput = ref('')
const timeout = ref(null)
const shownCardsList = ref([])
const countForUpload = 10
const lvlSortValue = ref(false)
const isIntersectingDisable = ref(false)

const filtersActive = computed(() => {
	return Boolean(props.cardState?.value) || Boolean(searchValue.value?.length) || lvlSortValue.value !== false
})

const filtersSummary = computed(() => {
	const parts = [props.cardState?.label ?? 'All']
	if (searchValue.value) parts.push(`“${searchValue.value}”`)
	if (lvlSortValue.value === true) parts.push('level ↑')
	if (lvlSortValue.value === 'high') parts.push('level ↓')
	return parts.join(' · ')
})

const cardsToolbarLabel = computed(() => {
	if (!props.cardsShow) return 'Cards'
	const n = cardsList.value.length
	return n ? `Cards (${n})` : 'Cards'
})

const cardsList = computed(() => {
	const { value: state } = props.cardState
	let list
	if (!state) {
		list = searchValue.value
			? cardsStore.getCards.filter(
					(card) => card.word.toLowerCase().includes(searchValue.value.toLowerCase()) || card.translate.toLowerCase().includes(searchValue.value.toLowerCase())
			  )
			: cardsStore.getCards
	} else {
		list = searchValue.value ? cardsStore[state].filter((card) => card.word.toLowerCase().includes(searchValue.value.toLowerCase())) : cardsStore[state]
	}

	if (lvlSortValue.value === true) return list.toSorted((a, b) => a.level - b.level)
	if (lvlSortValue.value === 'high') return list.toSorted((a, b) => b.level - a.level)
	return list
})

watch(cardsList, () => {
	resetCardsList()
})

const scrollShellToTop = () => {
	document.querySelector('.q-page-container')?.scrollTo(0, 0)
}

const resetCardsList = () => {
	shownCardsList.value = []
	scrollShellToTop()
	const shownLength = shownCardsList.value.length
	shownCardsList.value = cardsList.value.filter((card, index) => index >= shownLength && index < shownLength + countForUpload)
}

const onSearchInput = (value) => {
	searchInput.value = value
	clearTimeout(timeout.value)
	timeout.value = setTimeout(() => {
		searchValue.value = value
	}, 600)
}

const onIntersection = (entry) => {
	if (isIntersectingDisable.value) return
	if (entry.isIntersecting && entry.target.dataset.id === shownCardsList.value.at(-1)?.id) {
		const shownLength = shownCardsList.value.length
		const newPartOfCards = cardsList.value.filter((card, index) => index >= shownLength && index < shownLength + countForUpload)
		shownCardsList.value.push(...newPartOfCards)
	}
}

const updateShowCardsTrigger = (isShowValue) => {
	emits('cardsShowUpdate', isShowValue)
	if (isShowValue) {
		resetCardsList()
		isIntersectingDisable.value = true
		setTimeout(() => {
			isIntersectingDisable.value = false
		}, 1000)
	}
}

const deleteHandler = (cardId) => (shownCardsList.value = shownCardsList.value.filter((card) => card.id !== cardId))
</script>

<style lang="scss" scoped>
.cards-section {
	max-width: 400px;
	margin: 0 auto;
}

.cards-toolbar__toggle {
	border: 1px solid $grey-5;
	border-radius: 8px;
}

.filters-summary {
	line-height: 1.2;
}

.cards-list {
	background-color: white;
	padding-bottom: 8px;
}

.list-wrapper {
	padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
}
</style>