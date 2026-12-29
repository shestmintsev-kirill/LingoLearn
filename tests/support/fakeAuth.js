import { shallowRef } from 'vue'
import { vi } from 'vitest'

/** Stands in for 'firebase/auth' and 'vuefire': undefined — not known yet, null — logged out */
export const currentUser = shallowRef(null)

export const useCurrentUser = () => currentUser
export const useFirebaseAuth = () => ({})

export class GoogleAuthProvider {}
export const createUserWithEmailAndPassword = vi.fn()
export const sendEmailVerification = vi.fn()
export const sendPasswordResetEmail = vi.fn()
export const signInWithEmailAndPassword = vi.fn()
export const signInWithPopup = vi.fn()
export const signOut = vi.fn()
