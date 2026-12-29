import { useAuthStore } from '@/stores/auth'
import { useProfilesStore } from '@/stores/profiles'
import { DEFAULT_PROFILE_ID, sessionStorageKey } from '@/helpers/profiles'

/** What a session knows about a card shown again. The text and level come from the card itself, so no words stay on the device */
export const toQueuedCard = ({ id, isTranslateShow, firstWasTranslate, isForgotten }) => ({ id, isTranslateShow, firstWasTranslate, isForgotten })

// The names in the storage are old: sessions saved by the previous versions must open too
const parse = (json) => {
	const stored = JSON.parse(json ?? 'null')
	return (
		stored && {
			sessionCardIds: stored.sessionCardIds ?? [],
			forgottenCards: (stored.refreshCardsIds ?? []).map(toQueuedCard),
			secondStepCards: (stored.secondStepCardsIds ?? []).map(toQueuedCard),
			mistakeIds: stored.mistakeIds ?? [],
			topic: stored.topic ?? ''
		}
	)
}
const stringify = ({ sessionCardIds = [], forgottenCards = [], secondStepCards = [], mistakeIds = [], topic = '' }) =>
	JSON.stringify({ sessionCardIds, refreshCardsIds: forgottenCards, secondStepCardsIds: secondStepCards, mistakeIds, topic })

/** The session belongs to the open profile */
const getKey = () => {
	const uid = useAuthStore().user?.uid
	const { activeProfileId } = useProfilesStore()
	return uid && activeProfileId ? sessionStorageKey(uid, activeProfileId) : null
}

export const loadSession = () => {
	const key = getKey()
	return key && parse(localStorage.getItem(key))
}

export const saveSession = (session) => {
	const key = getKey()
	if (key) localStorage.setItem(key, stringify(session))
}

export const dropSession = () => {
	const key = getKey()
	if (key) localStorage.removeItem(key)
}

export const removeFromSession = (cardId) => {
	const session = loadSession()
	if (!session) return
	const sessionCardIds = session.sessionCardIds.filter((id) => id !== cardId)
	// An empty list would mean "all due cards"
	if (!sessionCardIds.length && session.sessionCardIds.length) return dropSession()
	saveSession({
		...session,
		sessionCardIds,
		forgottenCards: session.forgottenCards.filter(({ id }) => id !== cardId),
		secondStepCards: session.secondStepCards.filter(({ id }) => id !== cardId)
	})
}

/** Older versions saved whole cards. Takes the words out of the sessions of every profile */
export const removeWordsFromSessions = (uid) => {
	const prefix = sessionStorageKey(uid, DEFAULT_PROFILE_ID) // keys of other profiles begin with it
	Object.keys(localStorage)
		.filter((key) => key.startsWith(prefix))
		.forEach((key) => localStorage.setItem(key, stringify(parse(localStorage.getItem(key)))))
}
