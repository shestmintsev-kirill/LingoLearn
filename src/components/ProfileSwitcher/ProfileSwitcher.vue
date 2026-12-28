<template>
	<q-btn-dropdown
		flat
		no-caps
		rounded
		color="grey-9"
		class="profile-switcher"
		menu-anchor="bottom middle"
		menu-self="top middle"
		content-class="profile-switcher__menu"
	>
		<template v-slot:label>
			<span class="text-subtitle1 text-weight-medium ellipsis">{{ profilesStore.activeProfile?.name }}</span>
		</template>
		<q-list>
			<q-item
				:key="profile.id"
				v-for="profile in profilesStore.profiles"
				v-close-popup
				clickable
				:active="profile.id === profilesStore.activeProfileId"
				active-class="bg-blue-1 text-primary"
				@click="switchHandler(profile.id)"
			>
				<q-item-section>
					<q-item-label class="profile-switcher__name">{{ profile.name }}</q-item-label>
					<q-item-label caption>
						{{ getLanguageLabel(profile.lang) }} · {{ cardsStore.getProfileCards(profile.id).length }} cards
					</q-item-label>
				</q-item-section>
				<q-item-section side>
					<q-btn
						v-close-popup
						flat
						round
						dense
						color="grey-7"
						icon="edit"
						aria-label="Edit profile"
						@click.stop="openDialog(profile)"
					/>
				</q-item-section>
			</q-item>
			<q-separator />
			<q-item
				v-close-popup
				clickable
				@click="openDialog(null)"
			>
				<q-item-section avatar>
					<q-icon
						name="add"
						color="primary"
					/>
				</q-item-section>
				<q-item-section>Add profile</q-item-section>
			</q-item>
		</q-list>
	</q-btn-dropdown>
</template>

<script setup>
import { useQuasar } from 'quasar'
import { useCardsStore } from '@/stores/cards'
import { useProfilesStore } from '@/stores/profiles'
import { getLanguageLabel } from '@/common/languages'
import ProfileDialog from '@/components/ProfileDialog/ProfileDialog.vue'
import snackBar from '@/services/snackBar'

const $q = useQuasar()
const cardsStore = useCardsStore()
const profilesStore = useProfilesStore()

const switchHandler = async (id) => {
	try {
		await profilesStore.switchProfile(id)
	} catch (error) {
		console.warn(error)
		snackBar.error('Something went wrong')
	}
}

const openDialog = (profile) => $q.dialog({ component: ProfileDialog, componentProps: { profile } })
</script>

<style lang="scss" scoped>
.profile-switcher {
	max-width: 100%;

	:deep(.q-btn__content) {
		flex-wrap: nowrap;
		min-width: 0;
	}
}

.profile-switcher__name {
	overflow-wrap: anywhere;
}
</style>

<style lang="scss">
.profile-switcher__menu {
	width: 280px;
}
</style>
