<template>
	<q-page class="flex flex-center light-blue-1">
		<q-card
			class="q-pb-md shadow-2 my_card"
			bordered
		>
			<q-card-section class="q-pa-none">
				<q-tabs
					v-model="authMode"
					no-caps
				>
					<q-tab
						:ripple="false"
						name="login"
						label="Log in"
					/>
					<q-tab
						:ripple="false"
						name="register"
						label="Register"
					/>
				</q-tabs>
				<q-separator />
			</q-card-section>
			<q-form
				class="q-px-md"
				:class="{ 'q-mt-xl': !isLogin }"
				@submit.prevent="submitAuth"
			>
				<q-card-section
					v-if="isLogin"
					class="text-center"
				>
					<div class="text-grey-9 text-h5 text-weight-bold q-mb-lg">Log in to your account</div>
					<div class="row justify-center q-gutter-md">
						<q-btn
							type="button"
							unelevated
							color="grey-2"
							:loading="isSubmitting"
							@click="signInWithGoogle"
						>
							<q-img
								width="25px"
								height="25px"
								src="@/assets/google-icon.svg"
								alt="Google Icon"
							/>
						</q-btn>
					</div>
				</q-card-section>
				<q-card-section
					v-else
					class="text-center"
				>
					<div class="text-grey-9 text-h5 text-weight-bold">Create an account</div>
				</q-card-section>
				<q-card-section class="q-pt-xs">
					<div
						v-if="isLogin"
						class="text-grey-9"
					>
						Or log in with an email
					</div>
					<q-input
						v-model="email"
						class="q-mt-md"
						color="grey-8"
						dense
						outlined
						type="email"
						autocomplete="email"
						label="Email Address"
						:rules="emailRules"
						lazy-rules
					/>
					<q-input
						v-model="password"
						dense
						color="grey-8"
						outlined
						class="q-mt-md"
						:autocomplete="isLogin ? 'current-password' : 'new-password'"
						label="Password"
						:type="isPwd ? 'password' : 'text'"
						:rules="passwordRules"
						lazy-rules
					>
						<template v-slot:append>
							<q-icon
								:name="isPwd ? 'visibility_off' : 'visibility'"
								class="cursor-pointer"
								@click="isPwd = !isPwd"
							/>
						</template>
					</q-input>
					<q-btn
						v-if="isLogin"
						type="button"
						flat
						dense
						no-caps
						class="q-mt-sm q-px-none text-grey-9"
						label="Forgot your password?"
						@click="onForgotPassword"
					/>
				</q-card-section>
				<q-card-section class="q-pt-none">
					<q-btn
						type="submit"
						color="dark"
						size="md"
						:label="isLogin ? 'Log in' : 'Register'"
						:loading="isSubmitting"
						no-caps
						class="full-width"
					/>
				</q-card-section>
			</q-form>
		</q-card>
	</q-page>
</template>

<script setup>
import { useAuthStore } from '@/stores/auth'
import { computed, ref } from 'vue'

const authStore = useAuthStore()

const email = ref('')
const password = ref('')
const isPwd = ref(true)
const authMode = ref('login')
const isSubmitting = ref(false)

const isLogin = computed(() => authMode.value === 'login')

const emailRules = [(val) => !!val?.trim() || 'Email is required']
const passwordRules = [
	(val) => !!val || 'Password is required',
	(val) => val.length >= 6 || 'Password must be at least 6 characters'
]

const signInWithGoogle = async () => {
	isSubmitting.value = true
	try {
		await authStore.signWithGoogle()
	} finally {
		isSubmitting.value = false
	}
}

const submitAuth = async () => {
	isSubmitting.value = true
	try {
		if (isLogin.value) await authStore.signInWithEmail(email.value, password.value)
		else await authStore.registerWithEmail(email.value, password.value)
	} catch {
		// error snackbar is shown in the store
	} finally {
		isSubmitting.value = false
	}
}

const onForgotPassword = () => authStore.sendPasswordReset(email.value)
</script>

<style lang="scss" scoped>
.my_card {
	width: 80vw;
	max-width: 500px;
	min-width: 250px;
	min-height: 433px;
	border-radius: 8px;
	box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1);
}
</style>