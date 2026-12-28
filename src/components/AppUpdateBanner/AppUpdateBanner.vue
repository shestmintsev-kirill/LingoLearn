<template>
	<div
		v-if="appUpdateAvailable"
		class="update-banner"
		role="status"
	>
		<span class="update-banner__text">New version is ready</span>
		<q-btn
			flat
			label="Later"
			@click="dismissAppUpdate"
		/>
		<q-btn
			unelevated
			class="update-banner__apply"
			label="Update"
			@click="applyAppUpdate"
		/>
	</div>
</template>

<script setup>
import { appUpdateAvailable, applyAppUpdate, dismissAppUpdate } from '@/services/appUpdate'
</script>

<style lang="scss" scoped>
.update-banner {
	position: fixed;
	top: calc(8px + env(safe-area-inset-top, 0px));
	right: 12px;
	left: 12px;
	z-index: 6000;
	display: flex;
	align-items: center;
	gap: 4px;
	max-width: 536px;
	margin: 0 auto;
	padding: 8px 8px 8px 16px;
	border-radius: 18px;
	background: var(--c-hero);
	color: var(--c-hero-text);
	box-shadow: var(--shadow-card);

	&__text {
		flex: 1;
		font-weight: 600;
		line-height: 1.3;
	}

	&__apply {
		background: var(--c-sun);
		color: var(--c-sun-ink);
	}
}
</style>
