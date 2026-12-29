import { db } from '@/plugins/firebase'
import { collection, doc } from 'firebase/firestore'

export const userCardsCollection = (uid) => collection(db, 'users', uid, 'cards')
export const userCardDoc = (uid, cardId) => doc(db, 'users', uid, 'cards', cardId)
export const userStatsCollection = (uid) => collection(db, 'users', uid, 'stats')
export const userStatsDoc = (uid, year) => doc(db, 'users', uid, 'stats', year)
export const userSettingsDoc = (uid) => doc(db, 'settings', uid)
