import { configure } from '@testing-library/dom'
import { afterEach, beforeEach, vi } from 'vitest'
import { spoken } from './browser'
import { fakeDb } from './fakeFirestore'

process.env.DEBUG_PRINT_LIMIT ??= '0' // a failed search prints the whole page otherwise

configure({ asyncUtilTimeout: 5000 })

// No test can reach the real project, not even by mistake
vi.mock('firebase/firestore', () => import('./fakeFirestore'))
vi.mock('firebase/auth', () => import('./fakeAuth'))
vi.mock('vuefire', () => import('./fakeAuth'))
vi.mock('@/plugins/firebase', () => ({ db: {}, firebaseApp: {}, analytics: Promise.resolve(null) }))

beforeEach(() => {
	fakeDb.reset()
	localStorage.clear()
	sessionStorage.clear()
	spoken.length = 0
})

afterEach(() => {
	vi.useRealTimers()
	vi.restoreAllMocks()
	vi.unstubAllGlobals()
	vi.unstubAllEnvs()
})
