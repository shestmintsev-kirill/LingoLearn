import { initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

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
// Cards are kept on the device, so the app opens and works offline; changes are sent once the network is back
export const db = initializeFirestore(firebaseApp, {
	localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
})

/** null in development and where the browser does not allow it */
export const analytics = import.meta.env.PROD
	? isSupported()
			.then((supported) => (supported ? getAnalytics(firebaseApp) : null))
			.catch(() => null)
	: Promise.resolve(null)
