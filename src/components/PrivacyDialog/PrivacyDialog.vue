<template>
	<q-dialog
		ref="dialogRef"
		@hide="onDialogHide"
	>
		<q-card class="app-dialog privacy">
			<div class="app-dialog__head">
				<h2 class="app-dialog__title">Your data</h2>
				<q-btn
					flat
					class="icon-btn"
					:icon="iconClose"
					aria-label="Close"
					@click="onDialogCancel"
				/>
			</div>

			<h3>What is stored</h3>
			<p>Your email, your cards with their progress, your settings and how many cards you learn a day.</p>
			<p>If you sign in with Google, your name and photo too.</p>

			<h3>Where</h3>
			<p>In Google Firebase. The app lets nobody but you open your cards. The owner of the app can reach the database to maintain it.</p>
			<p>A copy stays on your device, so the app works offline.</p>

			<h3>What others receive</h3>
			<p>Google Analytics counts visits and errors. It sees the kind of device, the browser and the country, but never your words or your email.</p>
			<p>Words are read aloud and dictated by your browser. Some browsers send the text or the recording to their maker for that.</p>
			<p>Your data is not sold, and there are no ads.</p>

			<h3>How to delete it</h3>
			<p>Settings → Delete account. It removes your cards, progress, settings and login at once. Google may keep its own backups for some time.</p>

			<h3>Questions</h3>
			<p>
				<a
					href="https://github.com/shestmintsev-kirill/LingoLearn/issues"
					target="_blank"
					rel="noopener"
				>
					Ask on GitHub
				</a>
				(what you write there is public)
			</p>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { useDialogPluginComponent } from 'quasar'
import { iconClose } from '@/common/icons'

defineEmits([...useDialogPluginComponent.emits])
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent()
</script>

<style lang="scss" scoped>
.privacy {
	line-height: 1.5;

	h3 {
		margin: 16px 0 4px;
		font-size: 16px;
		font-weight: 700;
		line-height: 1.3;
	}

	p {
		margin: 0 0 8px;
	}

	a {
		color: var(--q-primary);
	}
}
</style>
