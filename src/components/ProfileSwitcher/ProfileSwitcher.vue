<template>
	<q-btn
		flat
		class="profile-switcher"
		aria-label="Switch profile"
	>
		<span class="profile-switcher__current ellipsis">{{ profilesStore.activeProfile?.name }}</span>
		<q-icon
			:name="iconExpandMore"
			size="26px"
		/>
		<q-menu
			anchor="bottom left"
			self="top left"
			class="profile-switcher__menu"
		>
			<q-list>
				<q-item
					:key="profile.id"
					v-for="profile in profilesStore.profiles"
					v-close-popup
					clickable
					:active="profile.id === profilesStore.activeProfileId"
					active-class="profile-switcher__active"
					@click="switchHandler(profile.id)"
				>
					<q-item-section
						avatar
						class="menu-icon"
					>
						<span class="profile-switcher__lang">{{ profile.lang.toUpperCase() }}</span>
					</q-item-section>
					<q-item-section>
						<q-item-label class="profile-switcher__name">{{ profile.name }}</q-item-label>
						<q-item-label class="app-muted">{{ cardsStore.getProfileCards(profile.id).length }} cards</q-item-label>
					</q-item-section>
					<q-item-section side>
						<q-btn
							v-close-popup
							flat
							class="icon-btn"
							:icon="iconEdit"
							aria-label="Edit profile"
							@click.stop="openDialog(profile)"
						/>
					</q-item-section>
				</q-item>
				<q-item
					v-close-popup
					clickable
					@click="openDialog(null)"
				>
					<q-item-section
						avatar
						class="menu-icon"
					>
						<span class="profile-switcher__lang"><q-icon :name="iconAdd" /></span>
					</q-item-section>
					<q-item-section>Add profile</q-item-section>
				</q-item>
			</q-list>
		</q-menu>
	</q-btn>
</template>

<script setup>
import { useQuasar } from 'quasar'
import { useCardsStore } from '@/stores/cards'
import { useProfilesStore } from '@/stores/profiles'
import { iconAdd, iconEdit, iconExpandMore } from '@/common/icons'
import ProfileDialog from '@/components/ProfileDialog/ProfileDialog.vue'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'

const $q = useQuasar()
const cardsStore = useCardsStore()
const profilesStore = useProfilesStore()

const switchHandler = async (id) => {
	try {
		await profilesStore.switchProfile(id)
	} catch (error) {
		reportError(error, 'profile.switch')
		snackBar.error('Something went wrong')
	}
}

const openDialog = (profile) => $q.dialog({ component: ProfileDialog, componentProps: { profile } })
</script>

<style lang="scss" scoped>
.profile-switcher {
	min-width: 0;
	min-height: 44px;
	margin-left: -8px;
	padding: 0 8px;

	:deep(.q-btn__content) {
		flex-wrap: nowrap;
		min-width: 0;
	}

	&__current {
		font-size: 26px;
		font-weight: 700;
		line-height: 1.3; // room for descenders, the ellipsis class cuts them off
		letter-spacing: -0.02em;
	}

	&__lang {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 12px;
		background: var(--c-inset);
		font-size: 14px;
		font-weight: 700;
	}

	&__name {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	&__active {
		color: inherit;

		.profile-switcher__lang {
			background: var(--c-sun);
			color: var(--c-sun-ink);
		}
	}
}
</style>

<style lang="scss">
.profile-switcher__menu {
	min-width: min(300px, 95vw); // Quasar sets the width itself
}
</style>
