import { db } from '@/plugins/firebase'
import { reportError } from '@/services/errorReport'
import snackBar from '@/services/snackBar'
import { BATCH_LIMIT, userCardsCollection, userSettingsDoc, userStatsCollection } from '@/helpers/firestoreUser'
import {
	createUserWithEmailAndPassword,
	deleteUser,
	EmailAuthProvider,
	GoogleAuthProvider,
	reauthenticateWithCredential,
	reauthenticateWithPopup,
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
	waitForPendingWrites,
	writeBatch
} from 'firebase/firestore'
import { clearDeviceTraces } from '@/helpers/deviceTraces'
import { removeWordsFromSessions } from '@/helpers/savedSession'
import { withTimeout } from '@/helpers/offline'
import { defineStore } from 'pinia'
import { computed, ref, toRaw } from 'vue'
import { useCurrentUser, useFirebaseAuth } from 'vuefire'
import { demoUser, isDemo, leaveDemo } from '@/services/demo'

const DELETE_WAIT_MS = 30 * 1000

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
	// Otherwise Google silently takes the account used last time
	googleAuthProvider.setCustomParameters({ prompt: 'select_account' })
	const user = isDemo() ? ref(demoUser) : useCurrentUser()
	const isGoogleUser = computed(() => Boolean(user.value?.providerData?.some(({ providerId }) => providerId === 'google.com')))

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
	/** Unlike other writes, waits for the server: the login must not be deleted before the data */
	const deleteUserData = async (uid) => {
		const [cards, stats] = await Promise.all([userCardsCollection(uid), userStatsCollection(uid)].map(getDocsFromServer))
		// The settings go last: if something fails, the account can still be opened and deleted again
		const refs = [...[...cards.docs, ...stats.docs].map((snap) => snap.ref), userSettingsDoc(uid)]
		for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
			const batch = writeBatch(db)
			refs.slice(i, i + BATCH_LIMIT).forEach((ref) => batch.delete(ref))
			const isDeleted = await withTimeout(batch.commit().then(() => true), DELETE_WAIT_MS, false)
			if (!isDeleted) throw Object.assign(new Error('No answer from the server'), { code: 'unavailable' })
		}
	}
	/** Firebase deletes only those who have just proved who they are, so it is asked before anything is lost */
	const confirmIdentity = async (account, password) => {
		try {
			if (isGoogleUser.value) await reauthenticateWithPopup(account, googleAuthProvider)
			else await reauthenticateWithCredential(account, EmailAuthProvider.credential(account.email, password))
		} catch (error) {
			reportError(error, 'auth.confirm')
			snackBar.error(error?.code === 'auth/invalid-credential' ? 'Incorrect password' : getFirebaseAuthErrorMessage(error))
			throw error
		}
	}
	const deleteAccount = async (password) => {
		const account = toRaw(user.value) // Firebase compares it with its own object
		const { uid } = account
		await confirmIdentity(account, password)
		try {
			await deleteUserData(uid)
			await deleteUser(account)
		} catch (error) {
			reportError(error, 'auth.delete')
			snackBar.error('The account was not deleted. Check the connection and try again')
			throw error
		}
		clearDeviceTraces(uid)
		await clearLocalData().catch(console.warn)
		location.reload()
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
		isGoogleUser,
		createUserCollection,
		signWithGoogle,
		signInWithEmail,
		registerWithEmail,
		sendPasswordReset,
		logout,
		deleteAccount
	}
})