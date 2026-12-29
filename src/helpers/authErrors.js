const FIREBASE_AUTH_MESSAGES = {
	'auth/invalid-email': 'Invalid email address',
	'auth/user-disabled': 'This account has been disabled',
	'auth/user-not-found': 'No account found for this email',
	'auth/wrong-password': 'Incorrect password',
	'auth/invalid-credential': 'Invalid email or password',
	'auth/email-already-in-use': 'An account with this email already exists',
	'auth/weak-password': 'Password must be at least 6 characters',
	'auth/too-many-requests': 'Too many attempts. Try again later',
	'auth/network-request-failed': 'Network error. Check your connection',
	'auth/popup-closed-by-user': 'Sign-in cancelled',
	'auth/popup-blocked': 'Pop-up blocked. Allow pop-ups for this site',
	'auth/user-mismatch': 'This is another Google account. Choose the one you use here',
	'auth/missing-email': 'Enter your email address'
}

export const getFirebaseAuthErrorMessage = (error) => {
	const code = typeof error === 'string' ? error : error?.code
	return FIREBASE_AUTH_MESSAGES[code] ?? 'Something went wrong. Please try again.'
}