import { initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'
import { disableNetwork, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { isDemo } from '@/services/demo'

// Initialize Firebase
export const firebaseApp = initializeApp({
	apiKey: import.meta.env.VUE_APP_FIREBASE_API_KEY,
	authDomain: 'english-app-pwa.firebaseapp.com',
	projectId: 'english-app-pwa',
	storageBucket: 'english-app-pwa.appspot.com',
	messagingSenderId: '915160404778',
	appId: '1:915160404778:web:6c457df086a6ff47204453',
	measurementId: 'G-DP2H1QVF54'
})

/** Cards are kept on the device, so the app opens and works offline; changes are sent once the network is back */
const openAccountDb = () => initializeFirestore(firebaseApp, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })

/** A made-up project and no network: the demo cannot reach the real data, not even by mistake */
const openDemoDb = () => {
	const demoDb = initializeFirestore(initializeApp({ projectId: 'demo-lingolearn' }, 'demo'), { localCache: memoryLocalCache() })
	disableNetwork(demoDb)
	return demoDb
}

export const db = isDemo() ? openDemoDb() : openAccountDb()

/** null in development and where the browser does not allow it */
export const analytics = import.meta.env.PROD
	? isSupported()
			.then((supported) => (supported ? getAnalytics(firebaseApp) : null))
			.catch(() => null)
	: Promise.resolve(null)
