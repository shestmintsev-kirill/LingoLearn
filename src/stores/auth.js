import { db } from '@/plugins/firebase'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'
import { userCardsCollection, userSettingsDoc } from '@/helpers/firestoreUser'
import {
	createUserWithEmailAndPassword,
	GoogleAuthProvider,
	sendEmailVerification,
	sendPasswordResetEmail,
	signInWithEmailAndPassword,
	signInWithPopup,
	signOut
} from 'firebase/auth'
import { getFirebaseAuthErrorMessage } from '@/helpers/authErrors'
import {
	addDoc,
	clearIndexedDbPersistence,
	getDocFromCache,
	getDocFromServer,
	getDocsFromServer,
	setDoc,
	terminate,
	waitForPendingWrites
} from 'firebase/firestore'
import { removeWordsFromSessions } from '@/helpers/savedSession'
import { withTimeout } from '@/helpers/offline'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useCurrentUser, useFirebaseAuth } from 'vuefire'
import { demoUser, isDemo, leaveDemo } from '@/services/demo'

// An emoji instead of a translation: the user's native language is unknown
const welcomeCard = {
	date: new Date().toISOString(),
	example: 'Hello! Nice to meet you.',
	level: 1,
	translate: '👋',
	word: 'Hello'
}

export const useAuthStore = defineStore('auth', () => {
	const auth = useFirebaseAuth()
	const googleAuthProvider = new GoogleAuthProvider()
	const user = isDemo() ? ref(demoUser) : useCurrentUser()

	const signWithGoogle = async () => {
		try {
			await signInWithPopup(auth, googleAuthProvider)
		} catch (error) {
			reportError(error, 'auth.google')
			snackBar.error(getFirebaseAuthErrorMessage(error))
		}
	}

	const signInWithEmail = async (email, password) => {
		try {
			await signInWithEmailAndPassword(auth, email.trim(), password)
		} catch (error) {
			reportError(error, 'auth.login')
			snackBar.error(getFirebaseAuthErrorMessage(error))
			throw error
		}
	}

	const registerWithEmail = async (email, password) => {
		try {
			const { user: newUser } = await createUserWithEmailAndPassword(auth, email.trim(), password)
			await sendEmailVerification(newUser)
			snackBar.success('Account created. Check your inbox to verify your email.')
		} catch (error) {
			reportError(error, 'auth.register')
			snackBar.error(getFirebaseAuthErrorMessage(error))
			throw error
		}
	}

	const sendPasswordReset = async (email) => {
		const trimmedEmail = email?.trim()
		if (!trimmedEmail) {
			snackBar.error(getFirebaseAuthErrorMessage({ code: 'auth/missing-email' }))
			return
		}
		try {
			await sendPasswordResetEmail(auth, trimmedEmail)
			snackBar.success('Password reset email sent. Check your inbox.')
		} catch (error) {
			reportError(error, 'auth.reset')
			snackBar.error(getFirebaseAuthErrorMessage(error))
		}
	}
	/** Leaves no cards on the device. Changes that have not reached the server are kept until the next login */
	const clearLocalData = async () => {
		const isSynced = navigator.onLine && (await withTimeout(waitForPendingWrites(db).then(() => true), 3000, false))
		if (!isSynced) return
		await terminate(db)
		await clearIndexedDbPersistence(db)
	}
	const logout = async () => {
		if (isDemo()) return leaveDemo()
		try {
			removeWordsFromSessions(user.value.uid)
			await clearLocalData().catch(console.warn)
			await signOut(auth)
			location.reload()
		} catch (error) {
			reportError(error, 'auth.logout')
			snackBar.error('Something went wrong')
		}
	}
	/** Gives a new account its first card, once: a user who has deleted all cards does not need it back */
	const createUserCollection = async () => {
		if (isDemo()) {
			const { fillDemoAccount } = await import('@/services/demoAccount')
			return fillDemoAccount()
		}
		const { uid } = user.value
		const settingsRef = userSettingsDoc(uid)
		// The name is left from the time when cards were also moved here from an older place
		const isSetUp = (snap) => Boolean(snap?.data()?.legacyMigrated)
		if (isSetUp(await getDocFromCache(settingsRef).catch(() => null))) return
		// Only server data from here: an empty cache must not look like an empty account
		if (isSetUp(await getDocFromServer(settingsRef))) return

		const cardsSnap = await getDocsFromServer(userCardsCollection(uid))
		if (!cardsSnap.size) await addDoc(userCardsCollection(uid), welcomeCard)

		await setDoc(settingsRef, { legacyMigrated: true }, { merge: true })
	}

	return {
		user,
		createUserCollection,
		signWithGoogle,
		signInWithEmail,
		registerWithEmail,
		sendPasswordReset,
		logout
	}
})