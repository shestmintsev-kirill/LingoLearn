/** To compare words of cards. Old cards may have spaces around the word */
export const getWordKey = (word) => (typeof word === 'string' ? word.trim().toLowerCase() : '')

export const countCards = (count) => `${count} ${count === 1 ? 'card' : 'cards'}`
