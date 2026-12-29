<template>
	<div
		v-if="topics.length"
		class="topic-tags"
	>
		<span
			:key="topic"
			v-for="topic in topics"
			class="topic-tags__tag ellipsis"
		>
			{{ topic }}
		</span>
	</div>
</template>

<script setup>
defineProps({
	topics: { type: Array, required: true }
})
</script>

<style lang="scss" scoped>
.topic-tags {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin-top: 6px;

	&__tag {
		max-width: 100%;
		padding: 2px 8px;
		border-radius: 8px;
		background: var(--c-inset);
		color: var(--c-muted);
		font-size: 13px;
		font-weight: 600;
		line-height: 1.4;
	}
}
</style>
