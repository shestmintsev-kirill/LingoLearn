<template>
	<q-dialog
		ref="dialogRef"
		:persistent="isDeleting"
		@hide="onDialogHide"
	>
		<q-card class="q-dialog-plugin">
			<q-form
				class="q-pa-lg"
				@submit="onSubmit"
			>
				<div class="text-h6 q-mb-md">{{ profile ? 'Edit profile' : 'New profile' }}</div>
				<q-input
					v-model="name"
					filled
					autofocus
					maxlength="40"
					label="Name *"
					hint="For example: English, driving test"
					lazy-rules
					:rules="[(val) => !!val?.trim() || 'Please type a name']"
				/>
				<div class="text-caption text-grey-7 q-mt-md">Language you learn</div>
				<q-option-group
					v-model="lang"
					:options="languages"
					color="primary"
					inline
				/>
				<div class="row items-center q-mt-md">
					<q-btn
						v-if="profile && profilesStore.profiles.length > 1"
						flat
						no-caps
						color="negative"
						label="Delete"
						:loading="isDeleting"
						@click="confirmDelete"
					/>
					<q-space />
					<q-btn
						flat
						no-caps
						color="primary"
						label="Cancel"
						:disable="isDeleting"
						@click="onDialogCancel"
					/>
					<q-btn
						type="submit"
						no-caps
						color="primary"
						:label="profile ? 'Save' : 'Create'"
						:disable="isDeleting"
					/>
				</div>
			</q-form>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { useDialogPluginComponent, useQuasar } from 'quasar'
import { ref } from 'vue'
import { useCardsStore } from '@/stores/cards'
import { useProfilesStore } from '@/stores/profiles'
import { useSpeakStore } from '@/stores/speak'
import { languages } from '@/common/languages'
import snackBar from '@/services/snackBar'

defineEmits([...useDialogPluginComponent.emits])
const props = defineProps({
	profile: { type: [Object, null], default: null }
})

const $q = useQuasar()
const cardsStore = useCardsStore()
const profilesStore = useProfilesStore()
const speakStore = useSpeakStore()
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()

const name = ref(props.profile?.name ?? '')
const lang = ref(props.profile?.lang ?? 'en')
const isDeleting = ref(false)

const saveProfile = () => {
	if (!props.profile) return profilesStore.createProfile({ name: name.value, lang: lang.value })

	const { id } = props.profile
	const patch = { name: name.value.trim() }
	if (lang.value !== props.profile.lang) {
		// A voice belongs to one language, so it is picked again for the new one
		Object.assign(patch, { lang: lang.value, currentVoice: null })
		if (id === profilesStore.activeProfileId) speakStore.currentLanguage = lang.value
	}
	return profilesStore.updateProfile(id, patch)
}

const onSubmit = async () => {
	// The change is applied locally at once, so the dialog does not wait for the server
	onDialogOK()
	try {
		await saveProfile()
	} catch (error) {
		console.warn(error)
		snackBar.error('Something went wrong')
	}
}

const confirmDelete = () => {
	const { id, name: profileName } = props.profile
	const count = cardsStore.getProfileCards(id).length
	$q.dialog({
		title: 'Delete profile?',
		message: `“${profileName}” and its cards (${count}) will be deleted. This cannot be undone.`,
		cancel: true,
		persistent: true,
		ok: { color: 'negative', label: 'Delete' }
	}).onOk(async () => {
		isDeleting.value = true
		try {
			await cardsStore.deleteProfile(id)
			snackBar.success('Profile deleted')
			onDialogOK()
		} catch (error) {
			console.warn(error)
			snackBar.error('Something went wrong')
		} finally {
			isDeleting.value = false
		}
	})
}
</script>
