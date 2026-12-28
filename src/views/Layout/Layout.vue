<template>
	<div class="shell">
		<main
			ref="scrollRef"
			class="shell__scroll"
		>
			<div
				v-if="loading"
				class="app-spinner-page"
			>
				<q-spinner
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
		<nav
			v-if="!loading && tabsStore.tab !== 'Cards'"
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
import { useSpeakStore } from '@/stores/speak'
import { useTabsStore } from '@/stores/tabs'
import { useCardsStore } from '@/stores/cards'
import { useAuthStore } from '@/stores/auth'
import { useProfilesStore } from '@/stores/profiles'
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

const loading = ref(true)
const scrollRef = ref(null)

const dueCount = computed(() => cardsStore.getToLearnCards.length)

watch(
	() => tabsStore.tab,
	() => scrollRef.value?.scrollTo(0, 0)
)

onMounted(async () => {
	await authStore.createUserCollection()
	await profilesStore.loadProfiles()
	speakStore.setSpeechSynthesis()
	loading.value = false
})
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
