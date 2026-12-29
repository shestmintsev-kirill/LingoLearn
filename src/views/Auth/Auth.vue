<template>
	<main class="auth">
		<div class="auth__inner">
			<div
				class="auth__deck"
				aria-hidden="true"
			>
				<span />
				<span />
				<span>Hello</span>
			</div>
			<h1 class="auth__title">Learn words that stick</h1>

			<div class="surface auth__card">
				<q-btn-toggle
					v-model="authMode"
					class="segmented"
					spread
					unelevated
					:ripple="false"
					:options="[
						{ label: 'Log in', value: 'login' },
						{ label: 'Register', value: 'register' }
					]"
				/>
				<q-form
					class="auth__form"
					@submit.prevent="submitAuth"
				>
					<q-input
						v-model="email"
						outlined
						type="email"
						autocomplete="email"
						label="Email"
						:rules="emailRules"
						lazy-rules
					/>
					<q-input
						v-model="password"
						outlined
						:autocomplete="isLogin ? 'current-password' : 'new-password'"
						label="Password"
						:type="isPwd ? 'password' : 'text'"
						:rules="passwordRules"
						lazy-rules
					>
						<template v-slot:append>
							<q-btn
								flat
								class="icon-btn"
								:icon="isPwd ? iconHidden : iconVisible"
								:aria-label="isPwd ? 'Show password' : 'Hide password'"
								@click="isPwd = !isPwd"
							/>
						</template>
					</q-input>
					<q-btn
						type="submit"
						unelevated
						color="primary"
						class="full-width btn-large"
						:label="isLogin ? 'Log in' : 'Create account'"
						:loading="isSubmitting"
					/>
					<q-btn
						v-if="isLogin"
						flat
						color="primary"
						class="full-width auth__forgot"
						label="Forgot your password?"
						@click="onForgotPassword"
					/>
				</q-form>
				<template v-if="isLogin">
					<div class="auth__or app-muted">or</div>
					<q-btn
						flat
						class="full-width btn-large auth__google"
						:disable="isSubmitting"
						@click="signInWithGoogle"
					>
						<img
							width="22"
							height="22"
							src="@/assets/google-icon.svg"
							alt=""
						>
						Continue with Google
					</q-btn>
				</template>
			</div>
			<q-btn
				flat
				class="full-width btn-large auth__demo"
				label="Try without an account"
				@click="startDemo"
			/>
			<q-btn
				flat
				class="full-width auth__privacy"
				label="How your data is used"
				@click="Dialog.create({ component: PrivacyDialog })"
			/>
		</div>
	</main>
</template>

<script setup>
import { useAuthStore } from '@/stores/auth'
import { Dialog } from 'quasar'
import { computed, ref } from 'vue'
import { iconHidden, iconVisible } from '@/common/icons'
import { startDemo } from '@/services/demo'
import PrivacyDialog from '@/components/PrivacyDialog/PrivacyDialog.vue'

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
.auth {
	display: flex;
	height: 100dvh;
	height: 100svh;
	padding: calc(24px + env(safe-area-inset-top, 0px)) 16px calc(24px + env(safe-area-inset-bottom, 0px));
	background: var(--c-hero);
	color: var(--c-hero-text);
	overflow-y: auto;
	touch-action: pan-y;

	&__inner {
		width: 100%;
		max-width: 420px;
		margin: auto;
	}

	&__deck {
		position: relative;
		width: 120px;
		height: 116px;
		margin: 0 auto 20px;

		span {
			position: absolute;
			inset: 4px 14px;
			display: grid;
			place-items: center;
			border-radius: 18px;
			background: var(--c-hero-soft);
			font-size: 24px;
			font-weight: 700;
			transform: rotate(-16deg);
			transform-origin: 50% 110%;
		}

		span:nth-child(2) {
			background: #ffffff;
			transform: rotate(-3deg);
		}

		span:nth-child(3) {
			background: var(--c-sun);
			color: var(--c-sun-ink);
			transform: rotate(10deg);
		}
	}

	&__title {
		margin: 0 0 20px;
		font-size: 30px;
		font-weight: 700;
		line-height: 1.15;
		letter-spacing: -0.02em;
		text-align: center;
	}

	&__card {
		padding: 16px;
		color: var(--c-text);
	}

	&__form {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-top: 18px;
	}

	&__forgot {
		min-height: 44px;
	}

	&__or {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 4px 0 10px;

		&::before,
		&::after {
			content: '';
			flex: 1;
			height: 1px;
			background: var(--c-line);
		}
	}

	&__demo {
		margin-top: 12px;
		background: var(--c-hero-soft);
	}

	&__privacy {
		min-height: 44px;
		margin-top: 4px;
		font-size: 14px;
	}

	&__google {
		background: var(--c-inset);

		img {
			margin-right: 10px;
		}
	}
}
</style>
