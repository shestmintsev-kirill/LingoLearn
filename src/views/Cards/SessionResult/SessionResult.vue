<template>
	<section
		class="session-result"
		:class="{ 'session-result--list': mistakes.length }"
	>
		<div class="session-result__mark"><q-icon :name="iconCheck" /></div>
		<h1 class="app-title">{{ isPractice ? 'Practice complete' : 'Session complete' }}</h1>
		<p class="app-muted">{{ summary }}</p>
		<p
			v-if="!isPractice && statsStore.streak.isTodayDone"
			class="session-result__streak"
		>
			<q-icon
				:name="iconStreak"
				size="22px"
			/>
			{{ statsStore.streak.length }}-day streak
		</p>
		<SessionMistakes
			v-if="mistakes.length"
			:cards="mistakes"
		/>
		<div class="session-result__actions">
			<q-btn
				v-if="moreCount"
				unelevated
				color="primary"
				class="btn-large"
				:label="isPractice ? 'Practice more' : 'Learn more'"
				@click="emit('more')"
			/>
			<q-btn
				:flat="!!moreCount"
				unelevated
				color="primary"
				class="btn-large"
				label="Done"
				@click="emit('close')"
			/>
		</div>
	</section>
</template>

<script setup>
import { computed } from 'vue'
import { iconCheck, iconStreak } from '@/common/icons'
import { countCards } from '@/helpers/text'
import { useStatsStore } from '@/stores/stats'
import SessionMistakes from '../SessionMistakes/SessionMistakes.vue'

const props = defineProps({
	total: { type: Number, required: true },
	/** Cards for one more session */
	moreCount: { type: Number, required: true },
	mistakes: { type: Array, required: true },
	topic: { type: String, default: '' },
	isPractice: Boolean
})
const emit = defineEmits(['more', 'close'])

const statsStore = useStatsStore()

const summary = computed(() => {
	const { total, moreCount, topic, isPractice } = props
	if (isPractice) return `${countCards(total)} practiced. Levels stay the same.`
	const rest = moreCount ? `${moreCount} still to learn` : 'Nothing left to learn'
	return `${countCards(total)} done. ${rest}${topic ? ` in “${topic}”` : ''}${moreCount ? '.' : ' for now.'}`
})
</script>

<style lang="scss" scoped>
.session-result {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 10px;
	padding-bottom: 48px;
	text-align: center;

	p {
		margin: 0;
	}

	// The list may be longer than the screen, the buttons stay in sight
	&--list {
		justify-content: flex-start;
		min-height: 0;
		padding-bottom: 0;
		overflow-y: auto;
		touch-action: pan-y;
	}

	&__streak {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 14px 6px 10px;
		border-radius: 18px;
		background: var(--c-sun);
		color: var(--c-sun-ink);
		font-weight: 700;
	}

	&--list &__mark {
		width: 64px;
		height: 64px;
		margin: 6px 0 4px;
		border-radius: 20px;
		font-size: 36px;
	}

	&--list &__actions {
		position: sticky;
		bottom: 0;
		margin-top: auto;
		padding-top: 12px;
		background: var(--c-page);
	}

	&__mark {
		flex: none;
		display: grid;
		place-items: center;
		width: 104px;
		height: 104px;
		margin-bottom: 14px;
		border-radius: 32px;
		background: var(--c-sun);
		color: var(--c-sun-ink);
		font-size: 56px;
		transform: rotate(-6deg);
	}

	&__actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
		width: 100%;
		max-width: 320px;
		margin-top: 18px;
	}
}
</style>
