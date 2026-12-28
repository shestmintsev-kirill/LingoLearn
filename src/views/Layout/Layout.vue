<template>
	<q-page
		v-show="!loading"
		padding
		class="layout-page"
	>
		<div class="app-page-container">
			<transition :name="tabsStore.currentAnimationName">
				<component
					:is="currentComponent"
					v-if="!loading"
				/>
			</transition>
		</div>
	</q-page>
	<q-page-sticky
		expand
		position="bottom"
	>
		<div class="full-width">
			<q-tabs
				:model-value="tabsStore.tab"
				dense
				class="bg-grey-1 text-grey-7 shadow-2 top-index"
				align="justify"
				indicator-color="transparent"
				active-color="black"
				@update:model-value="(tab) => tabsStore.setTab(tab)"
			>
				<q-tab
					:disable="!cardsStore.getToLearnCards.length"
					class="q-pa-md"
					name="Cards"
					icon="school"
				>
					<q-badge
						v-if="learnTabBadge"
						class="q-mb-lg"
						color="green"
						floating
						rounded
					>
						{{ learnTabBadge }}
					</q-badge>
				</q-tab>
				<q-tab
					class="q-pa-md"
					name="Home"
					icon="home"
				/>
				<q-tab
					class="q-pa-md"
					name="Settings"
					icon="settings"
				/>
			</q-tabs>
		</div>
	</q-page-sticky>
</template>

<script setup>
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useSpeakStore } from '@/stores/speak'
import { useTabsStore } from '@/stores/tabs'
import { useCardsStore } from '@/stores/cards'
import { useQuasar } from 'quasar'
import { useAuthStore } from '@/stores/auth'
import { useProfilesStore } from '@/stores/profiles'
import helpers from '@/helpers'
import { getLearnTabBadgeCount } from '@/helpers/learnQueue'

const $q = useQuasar()

const speakStore = useSpeakStore()
const tabsStore = useTabsStore()
const cardsStore = useCardsStore()
const authStore = useAuthStore()
const profilesStore = useProfilesStore()

const loading = ref(true)
const sessionStorageTick = ref(0)

const learnTabBadge = computed(() => {
	sessionStorageTick.value
	const stored = helpers.userLSStorageCards('get')
	return getLearnTabBadgeCount({
		toLearn: cardsStore.getToLearnCards,
		stored,
		shuffleArray: helpers.shuffleArray
	})
})

watch(
	() => cardsStore.getToLearnCards,
	() => {
		sessionStorageTick.value += 1
	},
	{ deep: true }
)

watch(
	() => tabsStore.tab,
	() => {
		sessionStorageTick.value += 1
	}
)

const currentComponent = computed(() => {
	const componentName = tabsStore.tab
	return defineAsyncComponent(() => import(`@/views/${componentName}/${componentName}`))
})

onMounted(() => {
	initialAppHandler()
})

const initialAppHandler = async () => {
	$q.loading.show()
	await authStore.createUserCollection()
	await profilesStore.loadProfiles()
	speakStore.setSpeechSynthesis()
	$q.loading.hide()
	loading.value = false
}
</script>

<style lang="scss" scoped>
.layout-page {
	box-sizing: border-box;
	/* Do not force full viewport height — avoids empty scroll on short pages */
	min-height: auto !important;
	padding-bottom: calc(88px + env(safe-area-inset-bottom, 0px)) !important;
}
</style>
