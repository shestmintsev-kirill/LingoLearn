import { describe, expect, it } from '@jest/globals'
import { getFirebaseAuthErrorMessage } from '@/helpers/authErrors'

describe('getFirebaseAuthErrorMessage', () => {
	it('maps known firebase codes', () => {
		expect(getFirebaseAuthErrorMessage({ code: 'auth/wrong-password' })).toBe('Incorrect password')
		expect(getFirebaseAuthErrorMessage({ code: 'auth/email-already-in-use' })).toBe(
			'An account with this email already exists'
		)
	})

	it('returns default message for unknown codes', () => {
		expect(getFirebaseAuthErrorMessage({ code: 'auth/unknown' })).toBe('Something went wrong. Please try again.')
	})
})