<template>
	<div class="settings-page column q-gutter-y-md">
		<q-btn
			flat
			round
			dense
			class="settings-menu-btn"
			icon="more_vert"
		>
			<q-menu
				anchor="bottom right"
				self="top right"
			>
				<q-list style="min-width: 160px">
					<q-item
						v-close-popup
						clickable
						@click="reloadApp"
					>
						<q-item-section>App update</q-item-section>
					</q-item>
				</q-list>
			</q-menu>
		</q-btn>

		<q-card
			bordered
			class="bg-white shadow-1"
		>
			<q-card-section>
				<div class="text-subtitle2 text-weight-medium q-mb-sm">Profile</div>
				<q-item
					v-if="authStore.user"
					class="q-px-none"
				>
					<q-item-section
						v-if="authStore.user.photoURL"
						avatar
					>
						<q-avatar>
							<img
								:src="authStore.user.photoURL"
								referrerpolicy="no-referrer"
							>
						</q-avatar>
					</q-item-section>
					<q-item-section>
						<q-item-label>{{ authStore.user.displayName }}</q-item-label>
						<q-item-label caption>{{ authStore.user.email }}</q-item-label>
					</q-item-section>
				</q-item>
				<q-btn
					class="full-width q-mt-sm"
					outline
					no-caps
					rounded
					color="grey-8"
					icon="logout"
					label="Log out"
					@click="logout"
				/>
			</q-card-section>
		</q-card>

		<q-card
			bordered
			class="bg-white shadow-1"
		>
			<q-card-section>
				<div class="text-subtitle2 text-weight-medium q-mb-sm">Cards</div>
				<q-toggle
					v-model="speakStore.showExamples"
					class="full-width justify-between"
					color="primary"
					label="Show examples while studying"
					left-label
				/>
			</q-card-section>
		</q-card>

		<q-card
			bordered
			class="bg-white shadow-1"
		>
			<q-card-section>
				<div class="text-subtitle2 text-weight-medium q-mb-md">Voice</div>
				<q-option-group
					v-model="speakStore.currentLanguage"
					class="flex justify-center q-mb-md"
					:options="languages"
					color="primary"
					inline
				/>
				<q-select
					v-model="speakStore.currentVoice"
					rounded
					dense
					outlined
					:options="speakStore.getPreparedVoices"
					option-label="label"
					label="Speaker"
				/>
				<div class="row items-center no-wrap q-mt-md">
					<q-icon
						class="q-mr-sm"
						name="speed"
						color="grey"
						size="28px"
					/>
					<q-slider
						v-model="speakStore.rate"
						class="col"
						:min="0.5"
						:max="2"
						:step="0.1"
						label
						:label-value="`Rate: ${speakStore.rate}`"
					/>
				</div>
				<div class="row items-center no-wrap q-mt-md">
					<q-icon
						class="q-mr-sm"
						name="interpreter_mode"
						color="grey"
						size="28px"
					/>
					<q-slider
						v-model="speakStore.pitch"
						class="col"
						:min="0"
						:max="3"
						:step="0.1"
						label
						:label-value="`Pitch: ${speakStore.pitch}`"
					/>
				</div>
			</q-card-section>
		</q-card>

		<q-card
			bordered
			class="bg-white shadow-1"
		>
			<q-card-section>
				<div class="text-subtitle2 text-weight-medium q-mb-sm">Test phrase</div>
				<q-input
					v-model="text"
					outlined
					dense
					bg-color="white"
					label="Example for voice checking"
					type="textarea"
					autogrow
				/>
				<div class="flex justify-center q-gutter-md q-mt-md">
					<q-btn
						round
						color="green"
						icon="play_arrow"
						@click="speakStore.speak(text)"
					/>
					<q-btn
						round
						color="red"
						icon="stop"
						@click="speakStore.stopSpeak"
					/>
				</div>
			</q-card-section>
		</q-card>

		<q-card
			bordered
			class="bg-white shadow-1 settings-danger"
		>
			<q-card-section>
				<div class="text-subtitle2 text-weight-medium text-negative q-mb-sm">Danger zone</div>
				<div class="text-caption text-grey-7 q-mb-md">
					Clears in-progress study queues stored on this device.
				</div>
				<q-btn
					outline
					no-caps
					rounded
					color="negative"
					class="full-width"
					label="Clean state of cards"
					@click="confirmCleanState"
				/>
			</q-card-section>
		</q-card>
	</div>
</template>

<script setup>
import { useSpeakStore } from '@/stores/speak'
import { useAuthStore } from '@/stores/auth'
import { useQuasar } from 'quasar'
import { ref, watch } from 'vue'
import snackBar from '@/services/snackBar'
import helpers from '@/helpers'

const languages = [
	{ label: 'English', value: 'en' },
	{ label: 'Italian', value: 'it' },
	{ label: 'French', value: 'fr' }
]
const initialTexts = {
	en: "This text is for checking the current speaker's voice",
	it: "Questo testo serve per controllare la voce dell'attuale oratore",
	fr: 'Ce texte sert a verifier la voix actuelle'
}

const speakStore = useSpeakStore()
const authStore = useAuthStore()
const $q = useQuasar()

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
		title: 'Clean study state?',
		message: 'This removes saved learning progress for the current session on this device.',
		cancel: true,
		persistent: true,
		ok: { color: 'negative', label: 'Clean' }
	}).onOk(() => {
		helpers.userLSStorageCards('delete')
		snackBar.success('The state of cards is empty')
	})
}

const logout = () => {
	$q.dialog({
		title: 'Confirm',
		message: 'Are you sure to logout?',
		cancel: true,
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
.settings-page {
	position: relative;
	padding-top: 8px;
}

.settings-menu-btn {
	position: absolute;
	top: 0;
	right: 0;
	z-index: 10;
}

.settings-danger {
	border-color: rgba(193, 0, 21, 0.35);
}
</style>