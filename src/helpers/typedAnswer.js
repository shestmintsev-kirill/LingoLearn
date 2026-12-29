/** Signs around the words mean nothing, and phones type curly quotes */
const normalize = (text) =>
	text
		.normalize('NFC')
		.toLowerCase()
		.replace(/[’‘ʼ`´]/g, "'")
		.replace(/[.,!?¿¡…;:"«»“”„()]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()

const removeAccents = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
const ARTICLES = ['the|an?|to', 'les?|la|une?|des', 'il|lo|gli|i|uno|una', 'el|los|las|unos|unas', 'der|die|das|den|dem|eine?|einen'].join('|')
const removeArticle = (text) => text.replace(new RegExp(`^(?:(?:${ARTICLES})\\s+|(?:l|un)'\\s*)(?=.)`), '')

/** What may be typed: "grey / gray" is any of the two, "colour (noun)" also works without the note */
const getVariants = (word) => {
	const variants = [word, ...word.split(/[/,;\n]/)]
	return [...new Set(variants.flatMap((variant) => [variant, variant.replace(/\([^)]*\)/g, ' ')]).map(normalize).filter(Boolean))]
}

/** Typed letters that are wrong, missing, extra or swapped */
const countTypos = (a, b) => {
	const rows = [Array.from({ length: b.length + 1 }, (_, index) => index)]
	for (let i = 1; i <= a.length; i++) {
		rows.push([i])
		for (let j = 1; j <= b.length; j++) {
			const isSame = a[i - 1] === b[j - 1]
			const isSwapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]
			rows[i][j] = Math.min(
				rows[i - 1][j] + 1,
				rows[i][j - 1] + 1,
				rows[i - 1][j - 1] + (isSame ? 0 : 1),
				isSwapped ? rows[i - 2][j - 2] + 1 : Infinity
			)
		}
	}
	return rows[a.length][b.length]
}
/** In a short word one other letter is usually another word: "dog" and "dig" */
const getAllowedTypos = ({ length }) => {
	if (length < 5) return 0
	return length < 10 ? 1 : 2
}

const simplify = (text) => removeArticle(removeAccents(text))

/** 'right' | 'close' — accents, the article or a typo | 'wrong' */
export const checkAnswer = (typed, word = '') => {
	const answer = normalize(typed)
	const variants = getVariants(word)
	if (variants.includes(answer)) return 'right'
	if (!answer) return 'wrong'

	const simpleAnswer = simplify(answer)
	const isClose = variants.map(simplify).some((variant) => countTypos(simpleAnswer, variant) <= getAllowedTypos(variant))
	return isClose ? 'close' : 'wrong'
}

/** The typed word belongs to another card with the same translation */
export const isSynonym = (typed, card, cards) => {
	const translation = normalize(card.translate ?? '')
	return cards.some(
		(other) => other.id !== card.id && normalize(other.translate ?? '') === translation && checkAnswer(typed, other.word) === 'right'
	)
}
