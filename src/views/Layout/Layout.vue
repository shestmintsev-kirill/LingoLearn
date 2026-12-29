<template>
	<div class="shell">
		<main
			ref="scrollRef"
			class="shell__scroll"
		>
			<div
				v-if="isLoading"
				class="app-spinner-page"
			>
				<div
					v-if="loadError || cardsStore.isLoadFailed"
					class="shell__error"
				>
					<h1 class="app-title">Could not load your cards</h1>
					<p class="app-muted">Check the connection and try again.</p>
					<q-btn
						unelevated
						color="primary"
						class="btn-large q-px-lg"
						label="Try again"
						@click="retry"
					/>
				</div>
				<q-spinner
					v-else
					color="primary"
					size="3em"
				/>
			</div>
			<transition
				v-else
				:name="tabsStore.currentAnimationName"
				mode="out-in"
			>
				<component :is="views[tabsStore.tab]" />
			</transition>
		</main>
		<div
			v-if="isDemoShown"
			class="shell__demo"
		>
			Demo: nothing is saved
			<q-btn
				flat
				dense
				no-caps
				class="shell__demo-leave"
				label="Sign up"
				@click="authStore.logout()"
			/>
		</div>
		<div
			v-else-if="!isLoading && !isOnline && !isDemo()"
			class="shell__offline"
			role="status"
		>
			Offline. Changes will be sent later.
		</div>
		<nav
			v-if="!isLoading && tabsStore.tab !== 'Cards'"
			class="tab-bar"
			aria-label="Main"
		>
			<button
				:key="item.name"
				v-for="item in navigation"
				type="button"
				class="tab-bar__item"
				:class="{ 'tab-bar__item--active': tabsStore.tab === item.name }"
				:aria-current="tabsStore.tab === item.name ? 'page' : undefined"
				@click="tabsStore.setTab(item.name)"
			>
				<span class="tab-bar__icon">
					<q-icon
						:name="item.icon"
						size="24px"
					/>
					<span
						v-if="item.name === 'Home' && dueCount"
						class="tab-bar__badge"
					>
						{{ dueCount > 99 ? '99+' : dueCount }}
					</span>
				</span>
				{{ item.label }}
			</button>
		</nav>
	</div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useOnline } from '@vueuse/core'
import { useSpeakStore } from '@/stores/speak'
import { useTabsStore } from '@/stores/tabs'
import { useCardsStore } from '@/stores/cards'
import { useAuthStore } from '@/stores/auth'
import { useProfilesStore } from '@/stores/profiles'
import { isDemo } from '@/services/demo'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'
import { iconCards, iconLearn, iconSettings } from '@/common/icons'
import Home from '@/views/Home/Home.vue'
import Library from '@/views/Library/Library.vue'
import Settings from '@/views/Settings/Settings.vue'
import Cards from '@/views/Cards/Cards.vue'

const views = { Home, Library, Settings, Cards }
const navigation = [
	{ name: 'Home', label: 'Learn', icon: iconLearn },
	{ name: 'Library', label: 'Cards', icon: iconCards },
	{ name: 'Settings', label: 'Settings', icon: iconSettings }
]

const speakStore = useSpeakStore()
const tabsStore = useTabsStore()
const cardsStore = useCardsStore()
const authStore = useAuthStore()
const profilesStore = useProfilesStore()

const isProfileLoading = ref(true)
const loadError = ref(false)
const isOnline = useOnline()
// The study screen picks cards for a session as it opens, so the cards must be there
const isLoading = computed(() => isProfileLoading.value || !cardsStore.isLoaded)
const scrollRef = ref(null)
const isDemoShown = computed(() => isDemo() && !isLoading.value && tabsStore.tab !== 'Cards')

const dueCount = computed(() => cardsStore.getToLearnCards.length)

watch(
	() => tabsStore.tab,
	() => scrollRef.value?.scrollTo(0, 0)
)

const load = async () => {
	loadError.value = false
	try {
		await authStore.createUserCollection()
		await profilesStore.loadProfiles()
	} catch (error) {
		reportError(error, 'app.load')
		loadError.value = true
		return
	}
	speakStore.setSpeechSynthesis()
	isProfileLoading.value = false
	// Asks the browser not to evict the saved cards when the device runs low on space
	if (!isDemo()) navigator.storage?.persist?.().catch(() => {})
}

const retry = () => {
	if (cardsStore.isLoadFailed) cardsStore.reloadCards()
	load()
}

// Profiles are not switched during a session, so this one was deleted on another device
watch(
	() => profilesStore.activeProfileId,
	(id, prevId) => {
		if (!prevId || tabsStore.tab !== 'Cards') return
		tabsStore.setTab('Home')
		snackBar.warning('This profile was deleted on another device')
	},
	{ flush: 'sync' }
)

onMounted(load)
</script>

<style lang="scss" scoped>
.shell {
	display: flex;
	flex-direction: column;
	height: 100dvh;
	height: 100svh;
	padding-top: env(safe-area-inset-top, 0px);
}

/* Scroll lives here (body has overflow:hidden + touch-action:none for PWA) */
.shell__scroll {
	flex: 1 1 0;
	min-height: 0;
	overflow-x: hidden;
	overflow-y: auto;
	-webkit-overflow-scrolling: touch;
	touch-action: pan-y;
	overscroll-behavior-y: contain;
}

.shell__error {
	padding: 24px;
	text-align: center;

	p {
		margin: 8px 0 20px;
	}
}

.shell__offline {
	flex: none;
	padding: 6px 16px;
	background: var(--c-inset);
	color: var(--c-muted);
	font-size: 14px;
	font-weight: 500;
	text-align: center;
}

.shell__demo {
	flex: none;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	padding: 0 16px;
	background: var(--c-sun);
	color: var(--c-sun-ink);
	font-size: 14px;
	font-weight: 500;
}

.shell__demo-leave {
	min-height: 44px;
	font-weight: 700;
	text-decoration: underline;
}

.tab-bar {
	flex: none;
	display: flex;
	justify-content: center;
	padding: 6px 12px calc(6px + env(safe-area-inset-bottom, 0px));
	background: var(--c-surface);
	border-top: 1px solid var(--c-line);

	&__item {
		flex: 1;
		max-width: 160px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 2px 0;
		border: 0;
		border-radius: 14px;
		background: none;
		color: var(--c-muted);
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;

		&:focus-visible {
			outline: 3px solid var(--q-primary);
		}
	}

	&__icon {
		position: relative;
		display: grid;
		place-items: center;
		width: 60px;
		height: 32px;
		border-radius: 16px;
		transition: background-color 0.18s ease-out;
	}

	&__item--active {
		color: var(--c-text);

		.tab-bar__icon {
			background: var(--c-inset);
			color: var(--q-primary);
		}
	}

	&__badge {
		position: absolute;
		top: -2px;
		left: 34px;
		min-width: 20px;
		padding: 0 5px;
		border-radius: 10px;
		background: var(--c-learn);
		color: var(--c-on-state);
		font-size: 11px;
		font-weight: 700;
		line-height: 18px;
		text-align: center;
	}
}
</style>
