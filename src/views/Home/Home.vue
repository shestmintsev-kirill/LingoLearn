<template>
	<div class="column items-center">
		<ProfileSwitcher class="q-mt-sm" />
		<div class="q-pa-md row q-gutter-md justify-between q-mb-xl full-width">
			<CardsCountWidget
				:key="index"
				v-for="(widget, index) in common.widgets"
				:color="widget.color"
				:count="cardsStore[widget.count].length"
				:label="widget.label"
				@click="openParticularCards(widget)"
			/>
		</div>
		<div class="column items-center full-width q-mb-xl q-px-md">
			<StudySessionStartCard
				v-model="selectedSessionSize"
				:due-count="dueCount"
				@start="startStudy"
			/>
			<q-card
				v-if="!dueCount"
				bordered
				class="home-empty-cta bg-grey-1 shadow-1 q-mt-md full-width"
			>
				<q-card-section class="text-center">
					<div class="text-body2 text-grey-8 q-mb-md">No cards to learn right now.</div>
					<div class="row q-gutter-sm justify-center">
						<q-btn
							no-caps
							rounded
							color="primary"
							label="Add card"
							@click="cardsStore.showAddingCardDialog()"
						/>
						<q-btn
							no-caps
							rounded
							outline
							color="primary"
							label="Bulk import"
							@click="cardsStore.showBulkImportDialog()"
						/>
					</div>
				</q-card-section>
			</q-card>
		</div>
		<CardsSection
			:cardsShow="cardsShow"
			:cardState="cardState"
			@cardsShowUpdate="(value) => cardsShow = value"
			@cardsStateUpdate="(value) => cardState = value"
		/>
	</div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useCardsStore } from '@/stores/cards'
import { useTabsStore } from '@/stores/tabs'
import { useAuthStore } from '@/stores/auth'
import { useProfilesStore } from '@/stores/profiles'
import CardsCountWidget from './CardsCountWidget/CardsCountWidget.vue'
import ProfileSwitcher from '@/components/ProfileSwitcher/ProfileSwitcher.vue'
import CardsSection from './CardsSection/CardsSection.vue'
import StudySessionStartCard from '@/components/StudySessionStartCard/StudySessionStartCard.vue'
import common from '@/common'
import helpers from '@/helpers'
import {
	getStudySessionSizePreference,
	hasUnfinishedSession,
	pickSessionCardIds,
	resolveSessionSizeSelection,
	setStudySessionSizePreference
} from '@/helpers/studySession'

const $q = useQuasar()
const cardsStore = useCardsStore()
const tabsStore = useTabsStore()
const authStore = useAuthStore()
const profilesStore = useProfilesStore()

const cardsShow = ref(false)
const cardState = ref({ label: 'All', value: '' })

const selectedSessionSize = ref(20)

const dueCount = computed(() => cardsStore.getToLearnCards?.length ?? 0)

const sessionLimit = computed(() => (selectedSessionSize.value === 'all' ? null : selectedSessionSize.value))

const sessionSizeLabel = computed(() => {
	if (selectedSessionSize.value === 'all') return 'all due cards'
	return `${selectedSessionSize.value} cards`
})

const applySavedPreference = () => {
	const uid = authStore.user?.uid
	const saved = getStudySessionSizePreference(uid)
	selectedSessionSize.value = resolveSessionSizeSelection(saved, dueCount.value)
}

onMounted(applySavedPreference)

watch(dueCount, (count, prevCount) => {
	if (count > 0 && !prevCount) applySavedPreference()
})

watch(() => profilesStore.activeProfileId, applySavedPreference)

watch(selectedSessionSize, (size) => {
	const uid = authStore.user?.uid
	if (!uid) return
	setStudySessionSizePreference(uid, size === 'all' ? null : size)
})

const openParticularCards = (widget) => {
	const { count: cardStateFromWidget } = widget
	cardsShow.value ||= true
	cardState.value = common.cardStates.find((card) => card.value === cardStateFromWidget)
}

const beginNewSession = () => {
	const toLearn = cardsStore.getToLearnCards
	if (!toLearn?.length) return
	helpers.userLSStorageCards('delete')
	const sessionCardIds = pickSessionCardIds(toLearn, sessionLimit.value, helpers.shuffleArray)
	helpers.userLSStorageCards('set', {
		refreshCardsIds: [],
		secondStepCardsIds: [],
		sessionCardIds
	})
	tabsStore.setTab('Cards')
}

const startStudy = () => {
	if (!dueCount.value) return

	const stored = helpers.userLSStorageCards('get')
	if (hasUnfinishedSession(stored)) {
		$q.dialog({
			title: 'Continue?',
			message: `You have an unfinished session. Continue or start a new one (${sessionSizeLabel.value})?`,
			cancel: { label: 'New session', flat: true, color: 'primary' },
			ok: { label: 'Continue', color: 'primary' },
			persistent: true
		})
			.onOk(() => {
				tabsStore.setTab('Cards')
			})
			.onCancel(() => {
				beginNewSession()
			})
		return
	}

	beginNewSession()
}
</script>

<style lang="scss" scoped>
.home-empty-cta {
	max-width: 280px;
	border-radius: 12px;
}
</style>