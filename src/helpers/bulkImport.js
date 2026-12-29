import { parseProgress } from '@/helpers/cardSchedule'
import { listTopics, normalizeTopics } from '@/helpers/topics'

const normalizeString = (value) => (typeof value === 'string' ? value.trim() : '')
const getWordKey = (word) => normalizeString(word).toLowerCase()

/** Exported files hold every profile, only the cards of the current one are taken */
const findProfile = (profiles, { name, lang } = {}) =>
	profiles.find((profile) => profile?.lang === lang && profile.name === name) ?? profiles.find((profile) => profile?.lang === lang)

const extractWordsArray = (parsed, activeProfile) => {
	if (Array.isArray(parsed)) return parsed
	if (parsed && Array.isArray(parsed.profiles)) return findProfile(parsed.profiles, activeProfile)?.words ?? []
	if (parsed && Array.isArray(parsed.words)) return parsed.words
	return null
}

export const parseBulkWordsJson = (rawJson, existingWords = [], activeProfile = undefined) => {
	if (!rawJson?.trim()) {
		return { items: [], error: null }
	}

	let parsed
	try {
		parsed = JSON.parse(rawJson)
	} catch {
		return { items: [], error: 'Invalid JSON format' }
	}

	const wordsArray = extractWordsArray(parsed, activeProfile)
	const isExportedFile = Array.isArray(parsed?.profiles)
	if (!wordsArray) {
		return { items: [], error: 'JSON must be an array of words or { "words": [...] }' }
	}

	if (!wordsArray.length) {
		return { items: [], error: 'No cards for this profile' }
	}

	// Old cards may have spaces around the word
	const existingSet = new Set(existingWords.map((card) => getWordKey(card.word)).filter(Boolean))
	const seenInImport = new Set()
	const knownTopics = listTopics(existingWords).map(({ name }) => name)

	const items = wordsArray.map((entry) => {
		const word = normalizeString(entry?.word)
		const translate = normalizeString(entry?.translate)
		const example = normalizeString(entry?.example)
		const isValid = word.length > 0 && translate.length > 0
		const wordKey = getWordKey(word)
		const isDuplicate = isValid && (existingSet.has(wordKey) || seenInImport.has(wordKey))

		if (isValid) seenInImport.add(wordKey)

		return {
			word,
			translate,
			example,
			topics: normalizeTopics(entry?.topics, knownTopics),
			progress: isExportedFile ? parseProgress(entry ?? undefined) : null,
			isValid,
			isDuplicate,
			selected: isValid && !isDuplicate
		}
	})

	return { items, error: null }
}

export const BULK_IMPORT_JSON_EXAMPLE = `[
  {
    "word": "apple",
    "translate": "🍎",
    "example": "I eat an apple every day.",
    "topics": ["food"]
  },
  {
    "word": "run",
    "translate": "🏃",
    "example": "I run every morning."
  }
]`
