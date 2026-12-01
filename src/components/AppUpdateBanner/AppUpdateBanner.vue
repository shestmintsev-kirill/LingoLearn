<template>
	<q-banner
		v-if="appUpdateAvailable"
		dense
		rounded
		class="app-update-banner bg-primary text-white"
		inline-actions
	>
		A new version of the app is ready.
		<template #action>
			<q-btn
				flat
				color="white"
				label="Later"
				@click="dismissAppUpdate"
			/>
			<q-btn
				flat
				color="white"
				label="Update"
				@click="applyAppUpdate"
			/>
		</template>
	</q-banner>
</template>

<script setup>
import { appUpdateAvailable, applyAppUpdate, dismissAppUpdate } from '@/services/appUpdate'
</script>

<style lang="scss" scoped>
.app-update-banner {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	z-index: 6000;
	border-radius: 0;
}
</style>