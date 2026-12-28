<template>
	<div class="app-page settings">
		<h1 class="app-title">Settings</h1>

		<section
			v-if="authStore.user"
			class="surface settings__account"
		>
			<q-avatar
				size="52px"
				class="settings__avatar"
			>
				<img
					v-if="authStore.user.photoURL"
					:src="authStore.user.photoURL"
					alt=""
					referrerpolicy="no-referrer"
				>
				<template v-else>{{ accountName[0]?.toUpperCase() }}</template>
			</q-avatar>
			<div class="settings__account-text">
				<div class="settings__account-name ellipsis">{{ accountName }}</div>
				<div
					v-if="authStore.user.displayName"
					class="app-muted ellipsis"
				>
					{{ authStore.user.email }}
				</div>
			</div>
			<q-btn
				flat
				class="icon-btn"
				:icon="iconLogout"
				aria-label="Log out"
				@click="logout"
			/>
		</section>

		<h2 class="settings__heading">Studying</h2>
		<section class="surface settings__group">
			<q-toggle
				v-model="speakStore.showExamples"
				class="settings__toggle"
				color="primary"
				label="Show examples"
				left-label
			/>
			<q-toggle
				v-model="speakStore.withShuffle"
				class="settings__toggle"
				color="primary"
				label="Shuffle sides"
				left-label
			/>
		</section>

		<h2 class="settings__heading">Voice</h2>
		<section class="surface settings__group settings__voice">
			<q-btn-toggle
				v-model="speakStore.currentLanguage"
				class="segmented"
				spread
				unelevated
				:ripple="false"
				:options="languages"
			/>
			<q-select
				v-model="speakStore.currentVoice"
				outlined
				:options="speakStore.getPreparedVoices"
				option-label="label"
				label="Speaker"
			/>
			<div>
				<div class="settings__slider-label">
					<span>Speed</span>
					<span>{{ speakStore.rate }}×</span>
				</div>
				<q-slider
					v-model="speakStore.rate"
					:min="0.5"
					:max="2"
					:step="0.1"
					aria-label="Speed"
				/>
			</div>
			<div>
				<div class="settings__slider-label">
					<span>Pitch</span>
					<span>{{ speakStore.pitch }}</span>
				</div>
				<q-slider
					v-model="speakStore.pitch"
					:min="0"
					:max="3"
					:step="0.1"
					aria-label="Pitch"
				/>
			</div>
			<div class="settings__test">
				<q-input
					v-model="text"
					outlined
					autogrow
					label="Test phrase"
					class="settings__test-input"
				/>
				<SpeakButton :text="text" />
			</div>
		</section>

		<h2 class="settings__heading">Appearance</h2>
		<section class="surface settings__group">
			<q-btn-toggle
				v-model="theme"
				class="segmented"
				spread
				unelevated
				:ripple="false"
				:options="themeOptions"
				@update:model-value="setTheme"
			/>
		</section>

		<h2 class="settings__heading">App</h2>
		<section class="surface settings__list">
			<q-item
				clickable
				@click="reloadApp"
			>
				<q-item-section>
					<q-item-label>Reload and update</q-item-label>
				</q-item-section>
				<q-item-section side><q-icon :name="iconReload" /></q-item-section>
			</q-item>
			<q-item
				clickable
				@click="confirmCleanState"
			>
				<q-item-section>
					<q-item-label class="text-negative">Drop unfinished session</q-item-label>
					<q-item-label class="app-muted">Card levels stay as they are</q-item-label>
				</q-item-section>
				<q-item-section side><q-icon :name="iconDelete" /></q-item-section>
			</q-item>
		</section>
	</div>
</template>

<script setup>
import { useSpeakStore } from '@/stores/speak'
import { useAuthStore } from '@/stores/auth'
import { useQuasar } from 'quasar'
import { computed, ref, watch } from 'vue'
import snackBar from '@/services/snackBar'
import helpers from '@/helpers'
import { languages } from '@/common/languages'
import { getSavedTheme, setTheme, themeOptions } from '@/services/theme'
import { iconDelete, iconLogout, iconReload } from '@/common/icons'
import SpeakButton from '@/components/SpeakButton/SpeakButton.vue'

const initialTexts = {
	en: "This text is for checking the current speaker's voice",
	it: "Questo testo serve per controllare la voce dell'attuale oratore",
	fr: 'Ce texte sert a verifier la voix actuelle'
}

const speakStore = useSpeakStore()
const authStore = useAuthStore()
const $q = useQuasar()

const theme = ref(getSavedTheme())
const accountName = computed(() => authStore.user?.displayName || authStore.user?.email || '')
const text = ref(initialTexts[speakStore.currentLanguage])

const reloadApp = () => {
	window.location.reload()
}

watch(
	() => speakStore.currentLanguage,
	(lang) => {
		text.value = initialTexts[lang]
	}
)

const confirmCleanState = () => {
	$q.dialog({
		title: 'Drop unfinished session?',
		message: 'The session saved on this device will start over. Card levels stay as they are.',
		cancel: { flat: true, label: 'Cancel' },
		persistent: true,
		ok: { unelevated: true, color: 'negative', label: 'Drop' }
	}).onOk(() => {
		helpers.userLSStorageCards('delete')
		snackBar.success('Session dropped')
	})
}

const logout = () => {
	$q.dialog({
		title: 'Log out?',
		cancel: { flat: true, label: 'Cancel' },
		ok: { unelevated: true, color: 'primary', label: 'Log out' },
		persistent: true
	})
		.onOk(async () => {
			await authStore.logout()
		})
		.onCancel(() => {})
		.onDismiss(() => {})
}
</script>

<style lang="scss" scoped>
.settings {
	&__heading {
		margin: 24px 4px 8px;
		font-size: 16px;
		font-weight: 700;
		line-height: 1.3;
	}

	&__account {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-top: 16px;
		padding: 14px 10px 14px 16px;
	}

	&__avatar {
		flex: none;
		background: var(--c-sun);
		color: var(--c-sun-ink);
		font-weight: 700;
	}

	&__account-text {
		flex: 1;
		min-width: 0;
		line-height: 1.35;
	}

	&__account-name {
		font-weight: 600;
	}

	&__group {
		padding: 12px 16px;
	}

	&__toggle {
		display: flex;
		justify-content: space-between;
		width: 100%;
		min-height: 48px;

		:deep(.q-toggle__label) {
			padding-left: 0;
		}
	}

	&__voice {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 16px;
	}

	&__slider-label {
		display: flex;
		justify-content: space-between;
		font-variant-numeric: tabular-nums;
	}

	&__test {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	&__test-input {
		flex: 1;
		min-width: 0;
	}

	&__list {
		overflow: hidden;

		.q-item {
			min-height: 56px;
		}

		.q-item + .q-item {
			border-top: 1px solid var(--c-line);
		}
	}
}
</style>
