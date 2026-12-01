<template>
	<q-layout view="lHh Lpr lFf">
		<AppUpdateBanner />
		<q-page-container
			class="light-blue-1"
			:class="{ 'app-shell--tabs': !!authStore.user }"
		>
			<div
				v-if="authStore.user === undefined"
				class="flex flex-center"
				style="min-height: 100vh"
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
import { useAuthStore } from './stores/auth'
import Auth from './views/Auth/Auth.vue'
import appView from './views/Layout/Layout.vue'
import useNetworkConnection from './hooks/useNetworkConnection.js'
import AppUpdateBanner from '@/components/AppUpdateBanner/AppUpdateBanner.vue'

useNetworkConnection()
const authStore = useAuthStore()
</script>
