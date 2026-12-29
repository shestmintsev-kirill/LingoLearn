<template>
	<div class="app-page home">
		<header class="home__header">
			<ProfileSwitcher />
			<StreakButton class="home__streak" />
			<q-btn
				flat
				class="icon-btn icon-btn--tinted"
				:icon="iconAdd"
				aria-label="Add card"
				@click="addCard()"
			/>
		</header>
		<StudyHero
			v-model="selectedSessionSize"
			:session="unfinishedSession"
			@update:model-value="saveSessionSize"
			@start="startNewSession"
			@continue="openSession"
		/>
		<CardsOverview @select="openLibrary" />
	</div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useCardsStore } from '@/stores/cards'
import { useTabsStore } from '@/stores/tabs'
import { useAuthStore } from '@/stores/auth'
import { useProfilesStore } from '@/stores/profiles'
import { usePracticeStore } from '@/stores/practice'
import { useSettingsStore } from '@/stores/settings'
import { holdKeyboard } from '@/helpers/keyboard'
import { useLibraryStore } from '@/stores/library'
import { useTopicsStore } from '@/stores/topics'
import CardsOverview from '@/components/CardsOverview/CardsOverview.vue'
import ProfileSwitcher from '@/components/ProfileSwitcher/ProfileSwitcher.vue'
import StreakButton from '@/components/StreakButton/StreakButton.vue'
import StudyHero from '@/components/StudyHero/StudyHero.vue'
import { iconAdd } from '@/common/icons'
import { useCardDialogs } from '@/composables/useCardDialogs'
import { loadSession, saveSession } from '@/helpers/savedSession'
import { buildLearnCards } from '@/helpers/learnQueue'
import {
	getSessionProgress,
	getStudySessionSizePreference,
	hasUnfinishedSession,
	resolveSessionSizeSelection,
	setStudySessionSizePreference
} from '@/helpers/studySession'

const { addCard } = useCardDialogs()
const cardsStore = useCardsStore()
const tabsStore = useTabsStore()
const authStore = useAuthStore()
const profilesStore = useProfilesStore()
const libraryStore = useLibraryStore()
const topicsStore = useTopicsStore()
const settingsStore = useSettingsStore()
const practiceStore = usePracticeStore()

const selectedSessionSize = ref(20)

const dueCards = computed(() => topicsStore.getDueCards(topicsStore.studyTopic))
const dueCount = computed(() => dueCards.value.length)

const unfinishedSession = computed(() => {
	const toLearn = cardsStore.getToLearnCards
	// localStorage is not reactive: read again for every profile and card change
	const stored = profilesStore.activeProfileId && loadSession()
	if (!toLearn.length || !hasUnfinishedSession(stored)) return null

	const learnCards = buildLearnCards({ ...stored, toLearn, shuffleArray: (cards) => cards })
	return learnCards.length ? { ...getSessionProgress(stored.sessionCardIds, learnCards), topic: topicsStore.resolveTopic(stored.topic) } : null
})

const applySavedPreference = () => {
	const saved = getStudySessionSizePreference(authStore.user?.uid)
	selectedSessionSize.value = resolveSessionSizeSelection(saved, dueCount.value)
}

onMounted(applySavedPreference)

// Also when cards are added or deleted, so the size always exists among the options
watch([dueCount, () => profilesStore.activeProfileId], applySavedPreference)

// Only an explicit choice is saved: a size lowered to fit fewer due cards is temporary
const saveSessionSize = (size) => {
	const uid = authStore.user?.uid
	if (uid) setStudySessionSizePreference(uid, size === 'all' ? null : size)
}

const openLibrary = (cardState) => {
	libraryStore.reset()
	libraryStore.cardState = cardState
	tabsStore.setTab('Library')
}

const openSession = () => {
	practiceStore.stop() // may be left from a closed app
	if (settingsStore.studyMode === 'typing') holdKeyboard()
	tabsStore.setTab('Cards')
}

const startNewSession = () => {
	if (!dueCount.value) return

	const limit = selectedSessionSize.value === 'all' ? null : selectedSessionSize.value
	saveSession({
		sessionCardIds: cardsStore.pickSession(limit, dueCards.value),
		topic: topicsStore.studyTopic
	})
	openSession()
}
</script>

<style lang="scss" scoped>
.home {
	display: flex;
	flex-direction: column;
	gap: 16px;

	&__header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	&__streak {
		margin-left: auto;
	}
}
</style>
