/** The locale is for speech recognition, the phrase is for trying a voice */
export const languages = [
	{ label: 'English', value: 'en', locale: 'en-US', testPhrase: "This text is for checking the current speaker's voice" },
	{ label: 'French', value: 'fr', locale: 'fr-FR', testPhrase: 'Ce texte sert à vérifier la voix actuelle' },
	{ label: 'German', value: 'de', locale: 'de-DE', testPhrase: 'Mit diesem Text kann man die aktuelle Stimme prüfen' },
	{ label: 'Italian', value: 'it', locale: 'it-IT', testPhrase: "Questo testo serve per controllare la voce dell'attuale oratore" },
	{ label: 'Spanish', value: 'es', locale: 'es-ES', testPhrase: 'Este texto sirve para comprobar la voz actual' }
]

const findLanguage = (lang) => languages.find(({ value }) => value === lang)

export const getLanguageLabel = (lang) => findLanguage(lang)?.label ?? lang
export const getLocale = (lang) => findLanguage(lang)?.locale ?? 'en-US'
export const getTestPhrase = (lang) => findLanguage(lang)?.testPhrase ?? ''
