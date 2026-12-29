<template>
	<q-dialog
		v-model="isOpen"
		position="bottom"
	>
		<q-card class="app-sheet activity">
			<div class="activity__head">
				<span
					class="activity__flame"
					:class="{ 'activity__flame--lit': streak.isTodayDone }"
				>
					<q-icon
						:name="iconStreak"
						size="32px"
					/>
				</span>
				<div>
					<h2 class="app-dialog__title">{{ streak.length ? `${streak.length}-day streak` : 'No streak yet' }}</h2>
					<div class="app-muted">{{ hint }}</div>
				</div>
			</div>

			<h3 class="activity__title">Cards learned, last 7 days</h3>
			<ol class="activity__chart">
				<li
					:key="day.key"
					v-for="day in days"
					class="activity__day"
					:class="{ 'activity__day--today': day.isToday }"
					:aria-label="`${day.name}: ${day.done}`"
				>
					<span class="activity__value">{{ day.done || '' }}</span>
					<span
						class="activity__bar"
						:style="{ height: `${day.height}px` }"
					/>
					<span class="activity__name">{{ day.shortName }}</span>
				</li>
			</ol>

			<dl class="activity__stats">
				<div>
					<dt>Today</dt>
					<dd>{{ today.done }}</dd>
				</div>
				<div>
					<dt>7 days</dt>
					<dd>{{ total }}</dd>
				</div>
				<div>
					<dt>No mistakes</dt>
					<dd>{{ total ? `${cleanShare}%` : '–' }}</dd>
				</div>
			</dl>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { iconStreak } from '@/common/icons'
import { useStatsStore } from '@/stores/stats'

const BAR_MAX_PX = 88
const BAR_MIN_PX = 6
const EMPTY_BAR_PX = 3

const statsStore = useStatsStore()

const isOpen = ref(false)

const streak = computed(() => statsStore.streak)
const today = computed(() => statsStore.week.at(-1))
const sum = (field) => statsStore.week.reduce((result, day) => result + day[field], 0)
const total = computed(() => sum('done'))
const cleanShare = computed(() => Math.round((1 - (sum('mistakes') / total.value)) * 100))

const hint = computed(() => {
	if (streak.value.isTodayDone) return 'Today is done. Come back tomorrow'
	return streak.value.length ? 'Learn a card today to keep it' : 'Learn a card to start one'
})

const days = computed(() => {
	const max = Math.max(1, ...statsStore.week.map(({ done }) => done))
	return statsStore.week.map((day) => ({
		...day,
		isToday: day === today.value,
		name: day.date.toLocaleDateString('en', { weekday: 'long' }),
		shortName: day.date.toLocaleDateString('en', { weekday: 'short' }),
		height: day.done ? Math.max(BAR_MIN_PX, Math.round((day.done / max) * BAR_MAX_PX)) : EMPTY_BAR_PX
	}))
})

const open = () => {
	isOpen.value = true
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
.activity {
	&__head {
		display: flex;
		align-items: center;
		gap: 14px;
	}

	&__flame {
		flex: none;
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		border-radius: 18px;
		background: var(--c-inset);
		color: var(--c-muted);

		&--lit {
			background: var(--c-sun);
			color: var(--c-sun-ink);
		}
	}

	&__title {
		margin: 22px 0 8px;
		font-size: 15px;
		font-weight: 600;
		line-height: 1.3;
	}

	&__chart {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		align-items: end;
		min-height: 134px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	&__day {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		color: var(--c-muted);
		font-size: 13px;

		&--today {
			color: var(--c-text);
			font-weight: 700;
		}
	}

	&__value {
		color: var(--c-text);
		font-variant-numeric: tabular-nums;
	}

	&__bar {
		width: 22px;
		border-radius: 4px 4px 0 0;
		background: var(--c-learned-fill);
	}

	&__stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		margin: 18px 0 0;

		div {
			padding: 10px 12px;
			border-radius: 14px;
			background: var(--c-inset);
		}

		dt {
			color: var(--c-muted);
			font-size: 13px;
			font-weight: 400;
		}

		dd {
			margin: 0;
			font-size: 20px;
			font-weight: 700;
		}
	}
}
</style>
