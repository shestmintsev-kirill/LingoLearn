<template>
	<form
		class="type-answer"
		@submit.prevent="submit"
	>
		<!-- 16px and more: iOS zooms into smaller fonts -->
		<input
			ref="inputRef"
			v-model="text"
			class="type-answer__input"
			type="text"
			:lang="lang"
			aria-label="Type the word"
			placeholder="Type the word"
			autocapitalize="off"
			autocomplete="off"
			autocorrect="off"
			spellcheck="false"
			enterkeyhint="done"
		>
	</form>
</template>

<script setup>
import { onMounted, ref } from 'vue'

defineProps({ lang: { type: String, default: undefined } })
const text = defineModel({ type: String, default: '' })
const emit = defineEmits(['check'])

const inputRef = ref(null)

const submit = () => {
	if (!text.value.trim()) return
	inputRef.value.blur() // closes the keyboard, the answer and the buttons are under it
	emit('check')
}

// Without scrolling: the card is still flying in
const focus = () => inputRef.value.focus({ preventScroll: true })
onMounted(focus)

defineExpose({ focus })
</script>

<style lang="scss" scoped>
.type-answer {
	width: 100%;

	&__input {
		width: 100%;
		min-height: 56px;
		padding: 0 16px;
		border: 2px solid var(--c-line);
		border-radius: var(--radius-control);
		background: var(--c-page);
		color: var(--c-text);
		font: inherit;
		font-size: 20px;
		font-weight: 600;
		text-align: center;
		outline: none;
		user-select: text;

		&:focus {
			border-color: var(--q-primary);
		}

		&::placeholder {
			color: var(--c-muted);
			font-weight: 400;
			opacity: 1;
		}
	}
}
</style>
