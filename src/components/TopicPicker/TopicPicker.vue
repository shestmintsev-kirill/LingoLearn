<template>
	<div class="topic-picker">
		<div
			v-if="names.length"
			class="topic-picker__list"
			role="group"
			aria-label="Topics"
		>
			<button
				:key="name"
				v-for="name in names"
				type="button"
				class="topic-picker__chip"
				:class="`topic-picker__chip--${getState(name)}`"
				:aria-pressed="ariaPressed[getState(name)]"
				@click="toggle(name)"
			>
				<q-icon
					v-if="getState(name) !== 'none'"
					:name="getState(name) === 'all' ? iconCheck : iconPartial"
					size="18px"
				/>
				<span class="ellipsis">{{ name }}</span>
			</button>
		</div>
		<q-input
			v-model="draft"
			outlined
			dense
			autocapitalize="off"
			maxlength="40"
			label="New topic"
			class="topic-picker__input"
			@keydown.enter.prevent="addDraft"
		>
			<template v-slot:append>
				<q-btn
					flat
					dense
					color="primary"
					label="Add"
					aria-label="Add topic"
					:disable="!draft?.trim()"
					@click="addDraft"
				/>
			</template>
		</q-input>
	</div>
</template>

<script setup>
import { computed } from 'vue'
import { useTopicsStore } from '@/stores/topics'
import { getTopicKey, normalizeTopics } from '@/helpers/topics'
import { iconCheck, iconPartial } from '@/common/icons'

const topicsStore = useTopicsStore()

const selected = defineModel({ type: Array, required: true })
/** Topics that only some of the edited cards have */
const partial = defineModel('partial', { type: Array, default: () => [] })
/** A typed name that is not added yet. The parent saves it too: people press Save right after typing */
const draft = defineModel('draft', { type: String, default: '' })

const ariaPressed = { all: 'true', some: 'mixed', none: 'false' }

// Topics the cards had at first go before the others: the list may be long. A tap must not move anything
const initialPartial = partial.value
const initial = [...selected.value, ...initialPartial]
const names = computed(() => normalizeTopics([...initial, ...topicsStore.names, ...selected.value]))

const has = (list, name) => list.some((item) => getTopicKey(item) === getTopicKey(name))
const without = (list, name) => list.filter((item) => getTopicKey(item) !== getTopicKey(name))

const getState = (name) => {
	if (has(selected.value, name)) return 'all'
	return has(partial.value, name) ? 'some' : 'none'
}

/** A topic of only some cards goes round: some, all, none and some again, so a wrong tap can be taken back */
const toggle = (name) => {
	const state = getState(name)
	selected.value = state === 'all' ? without(selected.value, name) : selected.value
	partial.value = without(partial.value, name)
	if (state === 'none' && has(initialPartial, name)) partial.value = [...partial.value, name]
	else if (state !== 'all') selected.value = [...selected.value, name]
}

const addDraft = () => {
	const [name] = normalizeTopics([draft.value], names.value)
	draft.value = ''
	if (!name || has(selected.value, name)) return
	partial.value = without(partial.value, name)
	selected.value = [...selected.value, name]
}
</script>

<style lang="scss" scoped>
.topic-picker {
	&__list {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		max-height: 148px;
		margin-bottom: 12px;
		overflow-y: auto;
		touch-action: pan-y;
	}

	&__chip {
		display: flex;
		align-items: center;
		gap: 4px;
		max-width: 100%;
		min-height: 44px;
		padding: 4px 14px;
		border: 0;
		border-radius: 14px;
		background: var(--c-inset);
		color: var(--c-text);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;

		&:focus-visible {
			outline: 3px solid var(--q-primary);
			outline-offset: -3px;
		}

		&--all {
			background: var(--q-primary);
			color: var(--c-on-state);
		}

		&--some {
			box-shadow: inset 0 0 0 2px var(--q-primary);
		}
	}
}
</style>
