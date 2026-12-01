export const SESSION_SIZE_STEP = 5
export const DEFAULT_SESSION_SIZE = 20

export const studySessionSizePreferenceKey = (uid) => `studySessionSize_${uid}`

export const buildSessionSizeOptions = (dueCount) => {
	if (!dueCount) return []

	const numeric = []
	if (dueCount < SESSION_SIZE_STEP) {
		numeric.push({ value: dueCount, label: `${dueCount} cards` })
	} else {
		for (let n = SESSION_SIZE_STEP; n <= dueCount; n += SESSION_SIZE_STEP) {
			numeric.push({ value: n, label: `${n} cards` })
		}
	}

	return [...numeric, { value: 'all', label: 'All', isAll: true }]
}

export const resolveSessionSizeSelection = (preference, dueCount) => {
	if (preference === null) return 'all'

	const numericOptions = buildSessionSizeOptions(dueCount).filter((option) => !option.isAll)
	if (!numericOptions.length) return 'all'
	if (numericOptions.some((option) => option.value === preference)) return preference

	const withinDue = numericOptions.filter((option) => option.value <= preference)
	const fallback = withinDue.at(-1) ?? numericOptions[0]
	return fallback.value
}

export const getStudySessionSizePreference = (uid) => {
	if (!uid) return DEFAULT_SESSION_SIZE
	const raw = localStorage.getItem(studySessionSizePreferenceKey(uid))
	if (raw === 'all' || raw === 'null') return null
	const parsed = Number(raw)
	return Number.isFinite(parsed) ? parsed : DEFAULT_SESSION_SIZE
}

export const setStudySessionSizePreference = (uid, size) => {
	if (!uid) return
	const value = size === null ? 'all' : String(size)
	localStorage.setItem(studySessionSizePreferenceKey(uid), value)
}

export const pickSessionCardIds = (toLearnCards, limit, shuffleArray) => {
	const cards = [...toLearnCards]
	if (!cards.length) return []
	const shuffled = shuffleArray(cards)
	if (limit === null || limit === undefined) {
		return shuffled.map((card) => card.id)
	}
	const count = Math.min(limit, shuffled.length)
	return shuffled.slice(0, count).map((card) => card.id)
}

export const filterCardsBySession = (cards, sessionCardIds) => {
	if (!sessionCardIds?.length) return cards
	const allowed = new Set(sessionCardIds)
	return cards.filter((card) => allowed.has(card.id))
}

export const getSessionProgress = (sessionCardIds, learnCards) => {
	if (!sessionCardIds?.length) {
		return { total: 0, done: 0, remaining: 0, label: '' }
	}
	const total = sessionCardIds.length
	const allowed = new Set(sessionCardIds)
	const remainingIds = new Set()
	for (const card of learnCards) {
		if (card?.id && allowed.has(card.id)) remainingIds.add(card.id)
	}
	const remaining = remainingIds.size
	const done = total - remaining
	return {
		total,
		done,
		remaining,
		label: `${done}/${total}`
	}
}

export const hasUnfinishedSession = (stored) => {
	if (!stored) return false
	if (stored.sessionCardIds?.length) return true
	const hasQueues = (stored.refreshCardsIds?.length ?? 0) > 0 || (stored.secondStepCardsIds?.length ?? 0) > 0
	return hasQueues
}

export const plannedSessionCount = (dueCount, selectedSize) => {
	if (selectedSize === null || selectedSize === undefined) return dueCount
	return Math.min(selectedSize, dueCount)
}