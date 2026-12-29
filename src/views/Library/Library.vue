<template>
	<div class="app-page library">
		<header class="library__header">
			<div class="library__heading">
				<h1 class="app-title">Cards</h1>
				<div class="app-muted ellipsis">{{ profilesStore.activeProfile?.name }}</div>
			</div>
			<q-btn
				v-if="cardsStore.getCards.length"
				flat
				class="icon-btn icon-btn--tinted"
				:icon="iconSelect"
				aria-label="Select cards"
				:aria-pressed="isSelecting"
				@click="isSelecting ? stopSelecting() : startSelecting()"
			/>
			<q-btn
				flat
				class="icon-btn icon-btn--tinted"
				:icon="iconImport"
				aria-label="Import cards"
				@click="importCards()"
			/>
			<q-btn
				flat
				class="icon-btn icon-btn--tinted"
				:icon="iconAdd"
				aria-label="Add card"
				@click="addToTopic"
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
			<span class="library__count app-muted">{{ countCards(cardsList.length) }}</span>
			<q-btn
				v-if="topicsStore.topics.length"
				flat
				dense
				no-wrap
				class="library__sort library__topic"
				:icon="iconTopic"
				:aria-label="`Filter by topic: ${topicLabel}`"
			>
				<span class="ellipsis">{{ topicLabel }}</span>
				<q-menu
					anchor="bottom right"
					self="top right"
				>
					<q-list class="library__topics">
						<q-item
							:key="option.value"
							v-for="option in topicOptions"
							v-close-popup
							clickable
							:active="option.value === topic"
							:aria-current="option.value === topic"
							@click="libraryStore.topic = option.value"
						>
							<q-item-section class="library__topic-name">{{ option.label }}</q-item-section>
							<q-item-section side>{{ option.count }}</q-item-section>
						</q-item>
						<q-separator />
						<q-item
							v-close-popup
							clickable
							@click="$q.dialog({ component: TopicsDialog })"
						>
							<q-item-section
								avatar
								class="menu-icon"
							>
								<q-icon :name="iconEdit" />
							</q-item-section>
							<q-item-section>Edit topics</q-item-section>
						</q-item>
					</q-list>
				</q-menu>
			</q-btn>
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

		<q-btn
			v-if="canPractice"
			unelevated
			color="primary"
			class="library__practice btn-large"
			:label="practiceLabel"
			@click="startPractice"
		/>

		<div
			v-if="cardsList.length"
			class="surface library__list"
		>
			<CardItem
				:key="card.id"
				v-for="card in shownCards"
				:card="card"
				:isSelecting="isSelecting"
				:isSelected="selectedIds.has(card.id)"
				@hold="holdHandler(card.id)"
				@toggle="toggleCard(card.id)"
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
			<p class="app-muted">{{ emptyText }}</p>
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
				@click="addToTopic"
			/>
		</div>

		<div
			v-if="isSelecting"
			class="library__selection"
			role="toolbar"
			aria-label="Selected cards"
		>
			<q-btn
				flat
				class="icon-btn"
				:icon="iconClose"
				aria-label="Stop selecting"
				@click="stopSelecting"
			/>
			<span
				class="library__selected"
				role="status"
			>
				{{ selectedCards.length }} selected
			</span>
			<q-btn
				flat
				no-wrap
				class="library__select-all"
				:label="isAllSelected ? 'None' : 'All'"
				:aria-label="isAllSelected ? 'Select none' : 'Select all'"
				:disable="!cardsList.length"
				@click="toggleAll"
			/>
			<q-btn
				unelevated
				no-wrap
				color="primary"
				class="library__set-topics"
				label="Topics"
				aria-label="Set topics"
				:disable="!selectedCards.length"
				@click="openTopics"
			/>
		</div>
	</div>
</template>

<script setup>
import { useQuasar } from 'quasar'
import { computed, ref, watch } from 'vue'
import { useCardsStore } from '@/stores/cards'
import { useLibraryStore } from '@/stores/library'
import { useAuthStore } from '@/stores/auth'
import { usePracticeStore } from '@/stores/practice'
import { useProfilesStore } from '@/stores/profiles'
import { useSettingsStore } from '@/stores/settings'
import { useTabsStore } from '@/stores/tabs'
import { useTopicsStore } from '@/stores/topics'
import CardsTopicsDialog from '@/components/CardsTopicsDialog/CardsTopicsDialog.vue'
import TopicsDialog from '@/components/TopicsDialog/TopicsDialog.vue'
import { ALL_TOPICS, filterCardsByTopic, getTopicKey, listTopics, NO_TOPIC } from '@/helpers/topics'
import { shuffleArray } from '@/helpers/shuffle'
import { countCards } from '@/helpers/text'
import { useCardDialogs } from '@/composables/useCardDialogs'
import { holdKeyboard } from '@/helpers/keyboard'
import { getStudySessionSizePreference } from '@/helpers/studySession'
import common from '@/common'
import { iconAdd, iconClose, iconEdit, iconImport, iconSearch, iconSelect, iconSort, iconTopic } from '@/common/icons'
import CardItem from './CardItem/CardItem.vue'

const PAGE_SIZE = 25

const sortOptions = [
	{ label: 'Default order', value: 'none' },
	{ label: 'Lowest level first', value: 'asc' },
	{ label: 'Highest level first', value: 'desc' }
]

const { addCard, importCards } = useCardDialogs()
const cardsStore = useCardsStore()
const libraryStore = useLibraryStore()
const profilesStore = useProfilesStore()
const topicsStore = useTopicsStore()
const authStore = useAuthStore()
const practiceStore = usePracticeStore()
const settingsStore = useSettingsStore()
const tabsStore = useTabsStore()
const $q = useQuasar()

const shownCount = ref(PAGE_SIZE)

const sortLabel = computed(() => (libraryStore.sort === 'none' ? 'Sort' : sortOptions.find(({ value }) => value === libraryStore.sort).label))

// The filter may name a topic of another profile, or one that is gone
const topic = computed(() => topicsStore.resolveTopic(libraryStore.topic))
const topicLabel = computed(() => {
	if (topic.value === ALL_TOPICS) return 'All topics'
	return topic.value === NO_TOPIC ? 'No topic' : topic.value
})

/** Cards that match everything but the topic, so the menu tells how many each topic would show */
const foundCards = computed(() => {
	const query = (libraryStore.search ?? '').trim().toLowerCase()
	return cardsStore[libraryStore.cardState || 'getCards'].filter(({ word, translate }) =>
		`${word ?? ''}\n${translate ?? ''}`.toLowerCase().includes(query)
	)
})
const foundCounts = computed(() => new Map(listTopics(foundCards.value).map(({ name, count }) => [getTopicKey(name), count])))
const topicOptions = computed(() => [
	{ label: 'All topics', value: ALL_TOPICS, count: foundCards.value.length },
	{ label: 'No topic', value: NO_TOPIC, count: filterCardsByTopic(foundCards.value, NO_TOPIC).length },
	...topicsStore.names.map((name) => ({ label: name, value: name, count: foundCounts.value.get(getTopicKey(name)) ?? 0 }))
])

const emptyText = computed(() => {
	if (!cardsStore.getCards.length) return 'No cards in this profile yet.'
	if (libraryStore.cardState === 'getHardCards' && !cardsStore.getHardCards.length) return 'No hard cards. Words you knew and forgot will be here.'
	return 'No cards match these filters.'
})

const cardsList = computed(() => {
	const cards = [...filterCardsByTopic(foundCards.value, topic.value)]
	if (libraryStore.sort === 'asc') cards.sort((a, b) => a.level - b.level)
	if (libraryStore.sort === 'desc') cards.sort((a, b) => b.level - a.level)
	return cards
})

const shownCards = computed(() => cardsList.value.slice(0, shownCount.value))

watch(
	() => [libraryStore.search, libraryStore.cardState, libraryStore.sort, topic.value],
	() => {
		shownCount.value = PAGE_SIZE
	}
)

const loadMore = ({ isIntersecting }) => {
	if (isIntersecting) shownCount.value += PAGE_SIZE
}

// A card added to the shown topic must not disappear from the list
const addToTopic = () => addCard(topicsStore.names.includes(topic.value) ? [topic.value] : [])

const isSelecting = ref(false)
/** Kept while the search and filters change, so cards can be gathered from several searches */
const selectedIds = ref(new Set())
const selectedCards = computed(() => cardsStore.getCards.filter(({ id }) => selectedIds.value.has(id)))
const isAllSelected = computed(() => cardsList.value.length > 0 && cardsList.value.every(({ id }) => selectedIds.value.has(id)))

const startSelecting = () => {
	isSelecting.value = true
}
const stopSelecting = () => {
	isSelecting.value = false
	selectedIds.value = new Set()
}
const toggleCard = (id) => {
	if (!selectedIds.value.delete(id)) selectedIds.value.add(id)
}
const toggleAll = () => {
	const isSelected = isAllSelected.value
	cardsList.value.forEach(({ id }) => (isSelected ? selectedIds.value.delete(id) : selectedIds.value.add(id)))
}

const canPractice = computed(() => libraryStore.cardState === 'getHardCards' && cardsList.value.length > 0 && !isSelecting.value)
const practiceLabel = computed(() => {
	const size = getStudySessionSizePreference(authStore.user?.uid) ?? Infinity
	return `Practice ${countCards(Math.min(size, cardsList.value.length))}`
})

/** Shuffled: nothing changes after a practice, so the same cards would come first every time */
const startPractice = () => {
	practiceStore.start(shuffleArray(cardsList.value.map(({ id }) => id)))
	if (settingsStore.studyMode === 'typing') holdKeyboard()
	tabsStore.setTab('Cards')
}

const holdHandler = (id) => {
	if (isSelecting.value) return
	startSelecting()
	toggleCard(id)
}

const openTopics = () => $q.dialog({ component: CardsTopicsDialog, componentProps: { cards: [...selectedCards.value] } }).onOk(stopSelecting)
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
		min-height: 44px;
		margin: 6px 4px;
		font-size: 14px;
	}

	&__practice {
		width: 100%;
		margin-bottom: 12px;
	}

	&__count {
		flex: 1;
		white-space: nowrap;
	}

	&__topic {
		min-width: 0;
		max-width: 50%;

		:deep(.q-btn__content) {
			min-width: 0;
			gap: 8px;
		}
	}

	&__topics {
		min-width: 220px;
		max-width: 280px;
	}

	&__topic-name {
		overflow-wrap: anywhere;
	}

	&__selection {
		position: sticky;
		bottom: 12px;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 4px;
		margin-top: 12px;
		padding: 8px;
		border-radius: 20px;
		background: var(--c-surface);
		box-shadow: var(--shadow-card), 0 0 0 1px var(--c-line);
	}

	&__selected {
		flex: 1;
		min-width: 0;
		font-weight: 600;
	}

	&__select-all {
		min-height: 44px;
		color: var(--q-primary);
	}

	&__set-topics {
		min-height: 44px;
		border-radius: 14px;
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
