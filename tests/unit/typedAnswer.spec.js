import { describe, expect, it } from 'vitest'
import { checkAnswer, isSynonym } from '@/helpers/typedAnswer'

describe('a typed word', () => {
	it.each([
		['Dog', 'dog'],
		[' get  up ', 'get up'],
		['l’amica', "l'amica"],
		['how are you', 'How are you?'],
		['gray', 'grey / gray'],
		['grey / gray', 'grey / gray'],
		['colour', 'colour (noun)'],
		['colour noun', 'colour (noun)'],
		['qué tal', '¿Qué tal?'],
		['e\u0301te\u0301', 'été'] // the same letters typed another way
	])('"%s" is right for "%s"', (typed, word) => expect(checkAnswer(typed, word)).toBe('right'))

	it.each([
		['ete', 'été'],
		['maison', 'la maison'],
		['le maison', 'la maison'],
		['amica', "l'amica"],
		['kitchne', 'kitchen'],
		['beautifull', 'beautiful'],
		['go', 'to go'],
		['el casa', 'la casa'],
		['nina', 'la niña'],
		['hund', 'der Hund'],
		['das Katze', 'die Katze'],
		['strasse', 'die Straße']
	])('"%s" is almost "%s"', (typed, word) => expect(checkAnswer(typed, word)).toBe('close'))

	it.each([
		['', 'dog'],
		['?', 'dog'],
		['dig', 'dog'],
		['la', 'la maison'],
		['der', 'der Hund'],
		['chicken', 'kitchen'],
		['grey', 'dog / cat'],
		['dog', '']
	])('"%s" is wrong for "%s"', (typed, word) => expect(checkAnswer(typed, word)).toBe('wrong'))

	it('may be another card with the same translation', () => {
		const big = { id: '1', word: 'big', translate: 'большой' }
		const cards = [big, { id: '2', word: 'large', translate: 'Большой ' }, { id: '3', word: 'small', translate: 'маленький' }]
		expect(isSynonym('large', big, cards)).toBe(true)
		expect(isSynonym('small', big, cards)).toBe(false)
		expect(isSynonym('big', big, cards)).toBe(false)
	})
})
