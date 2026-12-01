<template>
	<div class="column items-center">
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
			<q-btn
				class="q-pa-md q-mb-xs"
				:style="{ width: '250px' }"
				color="primary"
				rounded
				:disable="!dueCount"
				:label="startButtonLabel"
				@click="startStudy"
			/>
			<StudySessionSizePicker
				v-model="selectedSessionSize"
				:due-count="dueCount"
				:disable="!dueCount"
			/>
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
import CardsCountWidget from './CardsCountWidget/CardsCountWidget.vue'
import CardsSection from './CardsSection/CardsSection.vue'
import StudySessionSizePicker from '@/components/StudySessionSizePicker/StudySessionSizePicker.vue'
import common from '@/common'
import helpers from '@/helpers'
import {
	getStudySessionSizePreference,
	hasUnfinishedSession,
	pickSessionCardIds,
	plannedSessionCount,
	resolveSessionSizeSelection,
	setStudySessionSizePreference
} from '@/helpers/studySession'

const $q = useQuasar()
const cardsStore = useCardsStore()
const tabsStore = useTabsStore()
const authStore = useAuthStore()

const cardsShow = ref(false)
const cardState = ref({ label: 'All', value: '' })

const selectedSessionSize = ref(20)

const dueCount = computed(() => cardsStore.getToLearnCards?.length ?? 0)

const sessionLimit = computed(() => (selectedSessionSize.value === 'all' ? null : selectedSessionSize.value))

const startButtonLabel = computed(() => {
	if (!dueCount.value) return 'Start'
	if (selectedSessionSize.value === 'all') return 'Start'
	return `Start · ${plannedSessionCount(dueCount.value, sessionLimit.value)}`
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
			title: 'Study session',
			message: 'Continue your current session or start a new one with the selected size?',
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

<style lang="scss" scoped></style>