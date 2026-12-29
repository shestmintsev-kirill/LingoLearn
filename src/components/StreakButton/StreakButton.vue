<template>
	<q-btn
		flat
		no-wrap
		class="streak-btn"
		:class="{ 'streak-btn--lit': statsStore.streak.isTodayDone }"
		:aria-label="`Activity, streak: ${length} ${length === 1 ? 'day' : 'days'}`"
		@click="sheetRef.open()"
	>
		<q-icon
			:name="iconStreak"
			size="22px"
		/>
		<span class="streak-btn__length">{{ length }}</span>
		<ActivitySheet ref="sheetRef" />
	</q-btn>
</template>

<script setup>
import { computed, ref } from 'vue'
import { iconStreak } from '@/common/icons'
import ActivitySheet from '@/components/ActivitySheet/ActivitySheet.vue'
import { useStatsStore } from '@/stores/stats'

const statsStore = useStatsStore()

const sheetRef = ref(null)
const length = computed(() => statsStore.streak.length)
</script>

<style lang="scss" scoped>
.streak-btn {
	flex: none;
	min-width: 44px;
	height: 44px;
	min-height: 44px;
	padding: 0 14px 0 10px;
	border-radius: 22px;
	background: var(--c-inset);
	color: var(--c-muted);

	// Learned something today
	&--lit {
		background: var(--c-sun);
		color: var(--c-sun-ink);
	}

	&__length {
		margin-left: 4px;
		font-size: 16px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
}
</style>
