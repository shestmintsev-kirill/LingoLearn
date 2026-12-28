export const languages = [
	{ label: 'English', value: 'en' },
	{ label: 'Italian', value: 'it' },
	{ label: 'French', value: 'fr' }
]

export const getLanguageLabel = (lang) => languages.find(({ value }) => value === lang)?.label ?? lang
