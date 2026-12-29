const FLAG = 'isDemo'

/**
 * The app without an account: cards live in the memory of this tab, nothing is sent, a reload starts over.
 * See also plugins/firebase.js and demoAccount.js
 */
export const demoUser = { uid: 'demo', displayName: 'Demo', email: 'Nothing is saved' }

/** Links to the demo end with "?demo" */
if (new URLSearchParams(window.location.search).has('demo')) sessionStorage.setItem(FLAG, 'true')

export const isDemo = () => sessionStorage.getItem(FLAG) === 'true'

/** An unfinished session, the topic and the size of a session are remembered on the device */
export const clearDemoTraces = () => {
	Object.keys(localStorage)
		.filter((key) => key.split('_')[1] === demoUser.uid)
		.forEach((key) => localStorage.removeItem(key))
}

// The database is chosen when the app loads, so both ways go through a reload
export const startDemo = () => {
	sessionStorage.setItem(FLAG, 'true')
	window.location.assign('/')
}

export const leaveDemo = () => {
	clearDemoTraces()
	sessionStorage.clear()
	window.location.assign('/')
}
