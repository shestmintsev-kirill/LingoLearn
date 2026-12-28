import { db } from '@/plugins/firebase'
import snackBar from '@/services/snackBar'
import {
	legacyCardsCollection,
	legacySettingsDoc,
	userCardsCollection,
	userSettingsDoc
} from '@/helpers/firestoreUser'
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
import { addDoc, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore'
import { defineStore } from 'pinia'
import { useCurrentUser, useFirebaseAuth } from 'vuefire'

const BATCH_LIMIT = 500

const defaultUserSettings = {
	lang: 'en',
	currentVoice: null,
	pitch: 1,
	rate: 1,
	withShuffle: true,
	showExamples: true
}

const welcomeCard = {
	date: new Date().toISOString(),
	example: 'You start from your first word',
	level: 1,
	translate: 'Ваше первое слово',
	word: 'Your first word'
}

const migrateLegacyCards = async (uid, email) => {
	const target = userCardsCollection(uid)
	const [targetSnap, legacySnap] = await Promise.all([getDocs(target), getDocs(legacyCardsCollection(email))])
	if (legacySnap.empty) return

	const targetIds = new Set(targetSnap.docs.map((snap) => snap.id))
	const docsToCopy = legacySnap.docs.filter((snap) => !targetIds.has(snap.id))
	if (!docsToCopy.length) return

	for (let i = 0; i < docsToCopy.length; i += BATCH_LIMIT) {
		const batch = writeBatch(db)
		docsToCopy.slice(i, i + BATCH_LIMIT).forEach((cardSnap) => {
			batch.set(doc(target, cardSnap.id), cardSnap.data())
		})
		await batch.commit()
	}
}

const migrateLegacySettings = async (uid, email) => {
	const target = userSettingsDoc(uid)
	if ((await getDoc(target)).exists()) return

	const legacySnap = await getDoc(legacySettingsDoc(email))
	if (legacySnap.exists()) {
		await setDoc(target, legacySnap.data())
	}
}

export const useAuthStore = defineStore('auth', () => {
	const auth = useFirebaseAuth()
	const googleAuthProvider = new GoogleAuthProvider()
	const user = useCurrentUser()

	const signWithGoogle = async () => {
		try {
			await signInWithPopup(auth, googleAuthProvider)
		} catch (error) {
			console.warn(error)
			snackBar.error(getFirebaseAuthErrorMessage(error))
		}
	}

	const signInWithEmail = async (email, password) => {
		try {
			await signInWithEmailAndPassword(auth, email.trim(), password)
		} catch (error) {
			console.warn(error)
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
			console.warn(error)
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
			console.warn(error)
			snackBar.error(getFirebaseAuthErrorMessage(error))
		}
	}
	const logout = async () => {
		try {
			await signOut(auth)
			location.reload()
		} catch (error) {
			console.warn(error)
			snackBar.error('Something went wrong')
		}
	}
	const createUserCollection = async () => {
		const { uid, email } = user.value
		const legacySnap = await getDocs(legacyCardsCollection(email))

		await migrateLegacyCards(uid, email)
		await migrateLegacySettings(uid, email)

		const cardsSnap = await getDocs(userCardsCollection(uid))
		if (cardsSnap.size > 0) return

		if (!legacySnap.empty) return

		const settingsSnap = await getDoc(userSettingsDoc(uid))
		if (!settingsSnap.exists()) {
			await setDoc(userSettingsDoc(uid), defaultUserSettings)
		}

		await addDoc(userCardsCollection(uid), welcomeCard)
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