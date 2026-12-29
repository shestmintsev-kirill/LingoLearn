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
				:aria-label="isDemo() ? 'Leave the demo' : 'Log out'"
				@click="logout"
			/>
		</section>

		<h2 class="settings__heading">Studying</h2>
		<section class="surface settings__group">
			<button
				type="button"
				class="settings__row"
				@click="modeSheetRef.open()"
			>
				<span>How to study</span>
				<span class="settings__row-value">
					{{ getStudyModeLabel(settingsStore.studyMode) }}
					<q-icon
						:name="iconExpandMore"
						size="20px"
					/>
				</span>
			</button>
			<StudyModeSheet ref="modeSheetRef" />
			<q-toggle
				v-model="settingsStore.showExamples"
				class="settings__toggle"
				color="primary"
				label="Show examples"
				left-label
			/>
			<q-toggle
				v-model="settingsStore.autoPlay"
				class="settings__toggle"
				color="primary"
				label="Read words aloud"
				left-label
			/>
		</section>

		<h2 class="settings__heading">Voice</h2>
		<section class="surface settings__group settings__voice">
			<q-select
				v-model="speakStore.currentLanguage"
				behavior="menu"
				outlined
				emit-value
				map-options
				label="Language"
				:options="languages"
			/>
			<q-select
				v-model="speakStore.currentVoice"
				behavior="menu"
				outlined
				:options="speakStore.getPreparedVoices"
				option-label="label"
				label="Speaker"
			/>
			<div>
				<div class="settings__slider-label">
					<span>Speed</span>
					<span>{{ settingsStore.rate }}×</span>
				</div>
				<q-slider
					v-model="settingsStore.rate"
					:min="0.5"
					:max="2"
					:step="0.1"
					aria-label="Speed"
				/>
			</div>
			<div>
				<div class="settings__slider-label">
					<span>Pitch</span>
					<span>{{ settingsStore.pitch }}</span>
				</div>
				<q-slider
					v-model="settingsStore.pitch"
					:min="0"
					:max="MAX_PITCH"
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
				:disable="!cardsStore.allCards.length"
				@click="exportCards"
			>
				<q-item-section>
					<q-item-label>Export cards</q-item-label>
					<q-item-label class="app-muted">All profiles with progress, in one file</q-item-label>
				</q-item-section>
				<q-item-section side><q-icon :name="iconExport" /></q-item-section>
			</q-item>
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
			<q-item
				clickable
				@click="Dialog.create({ component: PrivacyDialog })"
			>
				<q-item-section>
					<q-item-label>Your data</q-item-label>
					<q-item-label class="app-muted">What is stored and who sees it</q-item-label>
				</q-item-section>
				<q-item-section side><q-icon :name="iconPrivacy" /></q-item-section>
			</q-item>
			<q-item
				v-if="!isDemo()"
				clickable
				@click="Dialog.create({ component: DeleteAccountDialog })"
			>
				<q-item-section>
					<q-item-label class="text-negative">Delete account</q-item-label>
					<q-item-label class="app-muted">With all cards and progress</q-item-label>
				</q-item-section>
				<q-item-section side><q-icon :name="iconDeleteAccount" /></q-item-section>
			</q-item>
		</section>
	</div>
</template>

<script setup>
import { useSpeakStore } from '@/stores/speak'
import { useSettingsStore } from '@/stores/settings'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import { useCardsStore } from '@/stores/cards'
import { useProfilesStore } from '@/stores/profiles'
import { Dialog } from 'quasar'
import { computed, ref, watch } from 'vue'
import snackBar from '@/services/snackBar'
import { MAX_PITCH } from '@/helpers/profiles'
import { dropSession } from '@/helpers/savedSession'
import { countCards } from '@/helpers/text'
import { isDemo } from '@/services/demo'
import { confirm } from '@/services/confirm'
import { buildCardsExport, getExportFileName } from '@/helpers/cardExport'
import { saveFile } from '@/services/saveFile'
import { getTestPhrase, languages } from '@/common/languages'
import { getSavedTheme, setTheme, themeOptions } from '@/services/theme'
import { iconDelete, iconDeleteAccount, iconExpandMore, iconExport, iconLogout, iconPrivacy, iconReload } from '@/common/icons'
import { getStudyModeLabel } from '@/common/studyModes'
import DeleteAccountDialog from '@/components/DeleteAccountDialog/DeleteAccountDialog.vue'
import PrivacyDialog from '@/components/PrivacyDialog/PrivacyDialog.vue'
import SpeakButton from '@/components/SpeakButton/SpeakButton.vue'
import StudyModeSheet from '@/components/StudyModeSheet/StudyModeSheet.vue'

const speakStore = useSpeakStore()
const settingsStore = useSettingsStore()
const authStore = useAuthStore()
const appStore = useAppStore()
const cardsStore = useCardsStore()
const profilesStore = useProfilesStore()

const modeSheetRef = ref(null)
const theme = ref(getSavedTheme())
const accountName = computed(() => authStore.user?.displayName || authStore.user?.email || '')
const text = ref(getTestPhrase(speakStore.currentLanguage))

const exportCards = async () => {
	const { allCards } = cardsStore
	const content = JSON.stringify(buildCardsExport(allCards, profilesStore.profiles), null, 2)
	const file = new File([content], getExportFileName(), { type: 'application/json' })
	const result = await saveFile(file, { preferShare: appStore.isMobileDevice })
	if (result !== 'cancelled') snackBar.success(`Exported ${countCards(allCards.length)}`)
}

const reloadApp = () => {
	window.location.reload()
}

watch(
	() => speakStore.currentLanguage,
	(lang) => {
		text.value = getTestPhrase(lang)
	}
)

const confirmCleanState = async () => {
	const isConfirmed = await confirm({
		title: 'Drop unfinished session?',
		message: 'The session saved on this device will start over. Card levels stay as they are.',
		ok: 'Drop'
	})
	if (!isConfirmed) return
	dropSession()
	snackBar.success('Session dropped')
}

const logout = async () => {
	if (isDemo() || await confirm({ title: 'Log out?', ok: 'Log out', color: 'primary' })) await authStore.logout()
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

	&__row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		width: 100%;
		min-height: 48px;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		text-align: left;
		cursor: pointer;
	}

	&__row-value {
		display: flex;
		align-items: center;
		gap: 4px;
		color: var(--c-muted);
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
