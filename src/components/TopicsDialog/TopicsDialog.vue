<template>
	<q-dialog
		ref="dialogRef"
		@hide="onDialogHide"
	>
		<q-card class="app-dialog">
			<div class="app-dialog__head">
				<h2 class="app-dialog__title">Edit topics</h2>
				<q-btn
					flat
					class="icon-btn"
					:icon="iconClose"
					aria-label="Close"
					@click="onDialogCancel"
				/>
			</div>
			<ul
				v-if="topicsStore.topics.length"
				class="topics-list"
			>
				<li
					:key="topic.name"
					v-for="topic in topicsStore.topics"
					class="topics-list__item"
				>
					<div class="topics-list__text">
						<div class="topics-list__name">{{ topic.name }}</div>
						<div class="app-muted">{{ countCards(topic.count) }}</div>
					</div>
					<q-btn
						flat
						class="icon-btn"
						:icon="iconEdit"
						:aria-label="`Rename ${topic.name}`"
						@click="rename(topic.name)"
					/>
					<q-btn
						flat
						class="icon-btn"
						:icon="iconDelete"
						:aria-label="`Remove ${topic.name}`"
						@click="remove(topic)"
					/>
				</li>
			</ul>
			<p
				v-else
				class="app-muted"
			>
				No topics left.
			</p>
		</q-card>
	</q-dialog>
</template>

<script setup>
import { useDialogPluginComponent, useQuasar } from 'quasar'
import { useTopicsStore } from '@/stores/topics'
import { iconClose, iconDelete, iconEdit } from '@/common/icons'
import { countCards } from '@/helpers/text'
import { confirm } from '@/services/confirm'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'

defineEmits([...useDialogPluginComponent.emits])

const $q = useQuasar()
const topicsStore = useTopicsStore()
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent()

const run = async (change, message) => {
	try {
		await change()
		snackBar.success(message)
	} catch (error) {
		reportError(error, 'topics.edit')
		snackBar.error('Something went wrong')
	}
}

const rename = (name) => {
	$q.dialog({
		title: 'Rename topic',
		message: 'The name of another topic joins the two together.',
		prompt: { model: name, type: 'text', outlined: true, maxlength: 40, 'aria-label': 'Topic name', isValid: (value) => !!value.trim() && value.trim() !== name },
		cancel: { flat: true, label: 'Cancel' },
		ok: { unelevated: true, color: 'primary', label: 'Rename' }
	}).onOk((newName) => run(() => topicsStore.renameTopic(name, newName), 'Topic renamed'))
}

const remove = async ({ name, count }) => {
	const isConfirmed = await confirm({
		title: 'Remove topic?',
		message: `“${name}” will be taken off its cards (${count}). The cards stay.`,
		ok: 'Remove',
		persistent: false
	})
	if (isConfirmed) await run(() => topicsStore.removeTopic(name), 'Topic removed')
}
</script>

<style lang="scss" scoped>
.topics-list {
	margin: 0;
	padding: 0;
	list-style: none;

	&__item {
		display: flex;
		align-items: center;
		min-height: 60px;

		& + & {
			border-top: 1px solid var(--c-line);
		}
	}

	&__text {
		flex: 1;
		min-width: 0;
		line-height: 1.35;
	}

	&__name {
		font-weight: 600;
		overflow-wrap: anywhere;
	}
}
</style>
