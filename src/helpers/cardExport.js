import { filterCardsByProfile } from '@/helpers/profiles'

const toExportedCard = ({ word, translate, example = '', ...progress }) => {
	const card = { word, translate, example, ...progress }
	// Mean nothing outside of this account
	delete card.id
	delete card.profileId
	return card
}

/** Everything the user has, "Import cards" understands this format too */
export const buildCardsExport = (cards, profiles, now = new Date()) => ({
	app: 'LingoLearn',
	exportedAt: now.toISOString(),
	profiles: profiles.map(({ id, name, lang }) => ({
		name,
		lang,
		words: filterCardsByProfile(cards, profiles, id).map(toExportedCard)
	}))
})

export const getExportFileName = (now = new Date()) => {
	const pad = (number) => String(number).padStart(2, '0')
	return `LingoLearn-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}
