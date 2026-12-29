import { screen, waitFor, within } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { createPinia } from 'pinia'
import { Quasar } from 'quasar'
import { afterEach, vi } from 'vitest'
import { createApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/App.vue'
import quasarUserOptions from '@/plugins/quasar-user-options'
import { currentUser } from './fakeAuth'
import { fakeDb } from './fakeFirestore'

export const testUser = { uid: 'u1', email: 'user@example.test', emailVerified: true, displayName: 'Test User' }
export const cardsPath = `users/${testUser.uid}/cards`
export const settingsPath = `settings/${testUser.uid}`

export const daysAgo = (days) => new Date(Date.now() - (days * 24 * 60 * 60 * 1000)).toISOString()

/** A saved profile. Shuffle is off, so every card starts with its word */
export const makeProfile = (fields) => ({
	name: 'English',
	lang: 'en',
	createdAt: '',
	currentVoice: null,
	pitch: 1,
	rate: 1,
	withShuffle: false,
	typeAnswers: false,
	autoPlay: true,
	showExamples: true,
	...fields
})

/** An account that has been used before. Cards: { id: fields }, new cards by default */
export const seedAccount = ({ cards = {}, profiles = { default: makeProfile() }, activeProfileId = 'default' } = {}) => {
	fakeDb.seed({ [settingsPath]: { legacyMigrated: true, profiles, activeProfileId } })
	fakeDb.seed(
		Object.fromEntries(
			Object.entries(cards).map(([id, fields]) => [
				`${cardsPath}/${id}`,
				{ word: id, translate: `${id} translation`, example: '', level: 1, date: daysAgo(1), profileId: 'default', ...fields }
			])
		)
	)
}

export const readCard = (id) => fakeDb.read(`${cardsPath}/${id}`)
export const listCards = () => fakeDb.list(cardsPath)
export const readStats = () => fakeDb.list(`users/${testUser.uid}/stats`)
export const readSettings = () => fakeDb.read(settingsPath)

export const setConnection = (isOnline) => {
	vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline)
	fakeDb.setOnline(isOnline)
	window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'))
}

let closeApp = null

/** Opens the whole app the way main.js does, only Firebase is replaced */
export const openApp = async ({ user = testUser, page } = {}) => {
	closeApp?.()
	currentUser.value = user

	const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { render: () => null } }] })
	await router.push({ path: '/', query: page ? { page } : {} })

	const root = document.body.appendChild(document.createElement('div'))
	const app = createApp(App).use(Quasar, quasarUserOptions).use(createPinia()).use(router)
	app.mount(root)

	closeApp = () => {
		app.unmount()
		root.remove()
		// Dialogs and menus live outside of the app
		document.querySelectorAll('[id^="q-portal"]').forEach((portal) => portal.remove())
		closeApp = null
	}
	return { user: userEvent.setup(), router }
}

afterEach(async () => {
	closeApp?.()
	document.querySelectorAll('.app-toast button').forEach((button) => button.click())
	await waitFor(() => {
		if (document.querySelector('.app-toast')) throw new Error('A message is still on the screen')
	})
})

export const button = (name) => screen.findByRole('button', { name })
export const click = async (user, name) => {
	const element = await button(name)
	await waitFor(() => {
		if (element.disabled) throw new Error(`The button "${name}" is disabled`)
	})
	await user.click(element)
}
export const openTab = async (user, name) => user.click(await within(await screen.findByRole('navigation')).findByRole('button', { name: new RegExp(`${name}$`) }))
export const dialog = async () => within(await screen.findByRole('dialog'))
export const confirmIn = async (user, name) => user.click(await (await dialog()).findByRole('button', { name }))
