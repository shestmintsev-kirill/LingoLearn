import { doc, writeBatch } from 'firebase/firestore'
import { getStatsYear } from '@/helpers/activity'
import { getDayKey } from '@/helpers/cardSchedule'
import { clearDeviceTraces } from '@/helpers/deviceTraces'
import { userCardsCollection, userSettingsDoc, userStatsDoc } from '@/helpers/firestoreUser'
import { buildNewProfile, DEFAULT_PROFILE_ID } from '@/helpers/profiles'
import { db } from '@/plugins/firebase'
import { demoUser } from './demo'

const FRENCH_ID = 'french'

/** [word, translation, example] by topics */
const italian = {
	Food: [
		['pane', 'bread', 'Compro il pane ogni mattina.'],
		['formaggio', 'cheese', 'Questo formaggio è buonissimo.'],
		['colazione', 'breakfast', 'Faccio colazione alle otto.'],
		['fragola', 'strawberry', 'La fragola è matura.'],
		['cucchiaio', 'spoon', 'Mi passi un cucchiaio?'],
		['bicchiere', 'glass', 'Un bicchiere d’acqua, per favore.'],
		['aglio', 'garlic', 'Aggiungi un po’ di aglio.'],
		['cena', 'dinner', 'La cena è pronta.']
	],
	Travel: [
		['viaggio', 'journey', 'Buon viaggio!'],
		['biglietto', 'ticket', 'Ho perso il biglietto.'],
		['stazione', 'station', 'La stazione è vicina.'],
		['valigia', 'suitcase', 'La mia valigia è pesante.'],
		['ritardo', 'delay', 'Il treno è in ritardo.'],
		['spiaggia', 'beach', 'Andiamo in spiaggia!'],
		['strada', 'street', 'Questa strada è molto lunga.']
	],
	Home: [
		['finestra', 'window', 'Apri la finestra, per favore.'],
		['chiave', 'key', 'Dov’è la chiave?'],
		['cuscino', 'pillow', 'Il cuscino è morbido.'],
		['tetto', 'roof', 'Il gatto è sul tetto.'],
		['specchio', 'mirror', 'Si guarda allo specchio.'],
		['giardino', 'garden', 'I bambini giocano in giardino.']
	],
	Character: [
		['gentile', 'kind', 'È una persona gentile.'],
		['testardo', 'stubborn', 'Mio fratello è testardo.'],
		['coraggioso', 'brave', 'Sei stato coraggioso.'],
		['pigro', 'lazy', 'Oggi mi sento pigro.'],
		['timido', 'shy', 'Da bambino ero timido.']
	],
	'': [
		['nonostante', 'despite', 'Usciamo nonostante la pioggia.'],
		['magari', 'maybe', 'Magari domani.'],
		['ormai', 'by now', 'Ormai è tardi.'],
		['sognare', 'to dream', 'Sognare non costa nulla.'],
		['scegliere', 'to choose', 'Devo scegliere un libro.'],
		['dimenticare', 'to forget', 'Non dimenticare le chiavi.']
	]
}
const french = {
	Nature: [
		['forêt', 'forest', 'La forêt est calme.'],
		['oiseau', 'bird', 'Un oiseau chante.'],
		['pluie', 'rain', 'J’aime la pluie.'],
		['étoile', 'star', 'Regarde cette étoile !']
	]
}
const hardWords = new Set(['testardo', 'nonostante', 'scegliere', 'dimenticare'])

/** Known to different degrees, given to the cards in turn. "days" have passed since the last answer */
const progresses = [
	{ level: 2, days: 9, stability: 4, difficulty: 5 },
	{ level: 4, days: 2, stability: 15, difficulty: 5 },
	{ level: 6, days: 3, stability: 45, difficulty: 4 },
	{ level: 5, days: 40, stability: 12, difficulty: 5 },
	{ level: 9, days: 10, stability: 140, difficulty: 3 }
]
const hardProgress = { level: 3, days: 6, stability: 3, difficulty: 8.6, isLapsed: true }

/** [learned, with mistakes], today is the first one and still empty */
const history = [[0, 0], [20, 3], [15, 1], [24, 4], [10, 2], [18, 2], [14, 3], [9, 1], [11, 2]]

const getDaysAgo = (days) => {
	const date = new Date()
	date.setDate(date.getDate() - days)
	return date
}

const buildCards = (topics, profileId) =>
	Object.entries(topics)
		.flatMap(([topic, words]) => words.map((texts) => ({ topic, texts })))
		.map(({ topic, texts: [word, translate, example] }, index) => {
			const { days, ...progress } = hardWords.has(word) ? hardProgress : progresses[index % progresses.length]
			const card = { word, translate, example, profileId, date: getDaysAgo(days).toISOString(), isLapsed: false, ...progress }
			return topic ? { ...card, topics: [topic] } : card
		})

/** Not awaited: without the network the promise of a write never resolves, the cards are there at once */
export const fillDemoAccount = () => {
	const { uid } = demoUser
	const batch = writeBatch(db)
	clearDeviceTraces(uid)

	batch.set(userSettingsDoc(uid), {
		legacyMigrated: true,
		activeProfileId: DEFAULT_PROFILE_ID,
		profiles: {
			[DEFAULT_PROFILE_ID]: { ...buildNewProfile({ name: 'Italian', lang: 'it' }), createdAt: '', withShuffle: false },
			[FRENCH_ID]: buildNewProfile({ name: 'French', lang: 'fr' })
		}
	})
	const cards = [...buildCards(italian, DEFAULT_PROFILE_ID), ...buildCards(french, FRENCH_ID)]
	cards.forEach((card) => batch.set(doc(userCardsCollection(uid)), card))

	// A document holds one year, and the last days may belong to two of them
	const years = {}
	history.forEach(([done, mistakes], daysAgo) => {
		const day = getDayKey(getDaysAgo(daysAgo))
		years[getStatsYear(day)] ??= {}
		if (done) years[getStatsYear(day)][day] = { [DEFAULT_PROFILE_ID]: { done, mistakes } }
	})
	Object.entries(years).forEach(([year, days]) => batch.set(userStatsDoc(uid, year), { days }))
	batch.commit()
}
