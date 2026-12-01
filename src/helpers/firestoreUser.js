import { db } from '@/plugins/firebase'
import { collection, doc } from 'firebase/firestore'

export const userCardsCollection = (uid) => collection(db, 'users', uid, 'cards')
export const userCardDoc = (uid, cardId) => doc(db, 'users', uid, 'cards', cardId)
export const userSettingsDoc = (uid) => doc(db, 'settings', uid)

export const legacyCardsCollection = (email) => collection(db, email)
export const legacySettingsDoc = (email) => doc(db, 'settings', email)