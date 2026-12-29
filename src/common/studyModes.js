export const studyModes = [
	{ value: 'mixed', label: 'Both sides', hint: 'Starts with the word or its translation, at random' },
	{ value: 'word', label: 'Word first', hint: 'See the word, recall the translation' },
	{ value: 'typing', label: 'Typing', hint: 'See the translation, type the word' }
]

export const getStudyModeLabel = (mode) => studyModes.find(({ value }) => value === mode).label
