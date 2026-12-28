<template>
	<q-layout view="lHh Lpr lFf">
		<AppUpdateBanner />
		<q-page-container>
			<div
				v-if="authStore.user === undefined"
				class="app-spinner-page"
			>
				<q-spinner
					color="primary"
					size="3em"
				/>
			</div>
			<appView v-else-if="authStore.user" />
			<Auth v-else />
		</q-page-container>
	</q-layout>
</template>

<script setup>
import { watch } from 'vue'
import { useQuasar } from 'quasar'
import { useAuthStore } from './stores/auth'
import Auth from './views/Auth/Auth.vue'
import appView from './views/Layout/Layout.vue'
import useNetworkConnection from './hooks/useNetworkConnection.js'
import AppUpdateBanner from '@/components/AppUpdateBanner/AppUpdateBanner.vue'
import { syncThemeColor } from '@/services/theme'

useNetworkConnection()
const $q = useQuasar()
const authStore = useAuthStore()

watch(() => $q.dark.isActive, syncThemeColor, { immediate: true })
</script>
