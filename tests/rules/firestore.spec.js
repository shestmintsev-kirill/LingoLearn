import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const email = 'owner@example.test'
const card = { word: 'dog', translate: 'собака', level: 1 }

let env

beforeAll(async () => {
	env = await initializeTestEnvironment({
		projectId: 'demo-lingolearn',
		firestore: { rules: readFileSync('firestore.rules', 'utf8') }
	})
})
afterAll(() => env?.cleanup())

beforeEach(async () => {
	await env.clearFirestore()
	await env.withSecurityRulesDisabled(async (context) => {
		const db = context.firestore()
		const paths = ['users/owner/cards/dog', 'users/owner/stats/2026', 'settings/owner', `settings/${email}`, `${email}/dog`]
		await Promise.all(paths.map((path) => setDoc(doc(db, path), card)))
	})
})

const signIn = (uid, token) => env.authenticatedContext(uid, token).firestore()
const owner = () => signIn('owner', { email, email_verified: true })
const strangers = {
	'someone not signed in': () => env.unauthenticatedContext().firestore(),
	'another user': () => signIn('stranger', { email: 'stranger@example.test', email_verified: true }),
	'someone registered with the same email, not confirmed': () => signIn('stranger', { email, email_verified: false })
}

const expectAccess = async (assert, db, collectionPath, id) => {
	const ref = doc(db, collectionPath, id)
	await assert(getDoc(ref))
	await assert(setDoc(doc(db, collectionPath, `${id}2`), card))
	await assert(updateDoc(ref, { level: 2 }))
	await assert(deleteDoc(ref))
}

describe('the owner', () => {
	it('works with own cards', async () => {
		await assertSucceeds(getDocs(collection(owner(), 'users/owner/cards')))
		await expectAccess(assertSucceeds, owner(), 'users/owner/cards', 'dog')
	})

	it('works with own statistics', async () => {
		await assertSucceeds(getDocs(collection(owner(), 'users/owner/stats')))
		await expectAccess(assertSucceeds, owner(), 'users/owner/stats', '2026')
	})

	it('works with own settings', async () => {
		const ref = doc(owner(), 'settings/owner')
		await assertSucceeds(getDoc(ref))
		await assertSucceeds(setDoc(ref, { activeProfileId: 'default' }, { merge: true }))
	})
})

describe.each(Object.entries(strangers))('%s', (name, getDb) => {
	it('has no access to the cards', async () => {
		await assertFails(getDocs(collection(getDb(), 'users/owner/cards')))
		await expectAccess(assertFails, getDb(), 'users/owner/cards', 'dog')
	})

	it('has no access to the statistics', async () => {
		await assertFails(getDocs(collection(getDb(), 'users/owner/stats')))
		await expectAccess(assertFails, getDb(), 'users/owner/stats', '2026')
	})

	it('has no access to the settings', async () => {
		await assertFails(getDocs(collection(getDb(), 'settings')))
		await expectAccess(assertFails, getDb(), 'settings', 'owner')
	})
})

it('everything else is closed, even what old versions saved under the email of the user', async () => {
	await assertFails(getDocs(collection(owner(), email)))
	await expectAccess(assertFails, owner(), email, 'dog')
	await expectAccess(assertFails, owner(), 'settings', email)
	await assertFails(setDoc(doc(owner(), 'users/owner'), card))
})
