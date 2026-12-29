<template>
	<q-dialog
		ref="dialogRef"
		persistent
		@hide="onDialogHide"
	>
		<q-card class="app-dialog">
			<q-form @submit="onSubmit">
				<div class="app-dialog__head">
					<h2 class="app-dialog__title">Delete account?</h2>
				</div>
				<p class="q-mb-sm">
					Your login, {{ countCards(cardsStore.allCards.length) }} in all profiles, progress and settings will be deleted on all devices. This cannot be undone.
				</p>
				<p class="app-muted q-mb-md">To keep the cards, close this window and export them first.</p>
				<p v-if="authStore.isGoogleUser">Google will ask you to confirm that it is you.</p>
				<q-input
					v-else
					v-model="password"
					outlined
					type="password"
					autocomplete="current-password"
					label="Password"
					lazy-rules
					:disable="isDeleting"
					:rules="[(val) => !!val || 'Password is required']"
				/>
				<div class="row items-center justify-end q-mt-md">
					<q-btn
						flat
						color="primary"
						label="Cancel"
						:disable="isDeleting"
						@click="onDialogCancel"
					/>
					<q-btn
						type="submit"
						unelevated
						class="btn-large q-px-lg"
						color="negative"
						label="Delete account"
						:loading="isDeleting"
					/>
				</div>
			</q-form>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { useDialogPluginComponent } from 'quasar'
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useCardsStore } from '@/stores/cards'
import { countCards } from '@/helpers/text'

defineEmits([...useDialogPluginComponent.emits])
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()

const authStore = useAuthStore()
const cardsStore = useCardsStore()

const password = ref('')
const isDeleting = ref(false)

const onSubmit = async () => {
	isDeleting.value = true
	try {
		await authStore.deleteAccount(password.value)
		onDialogOK()
	} catch {
		// error snackbar is shown in the store
	} finally {
		isDeleting.value = false
	}
}
</script>
