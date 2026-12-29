import { describe, expect, it } from 'vitest'
import {
	buildDefaultProfile,
	buildNewProfile,
	filterCardsByProfile,
	getCardsOwnedByProfile,
	resolveActiveProfileId,
	sessionStorageKey,
	toProfilesList
} from '@/helpers/profiles'

const ids = (items) => items.map(({ id }) => id)

describe('profiles', () => {
	const profiles = toProfilesList({
		pIt: { name: 'Italian', lang: 'it', createdAt: '2026-12-28' },
		default: { name: 'English', lang: 'en', createdAt: '' }
	})
	const cards = [{ id: 'old' }, { id: 'en', profileId: 'default' }, { id: 'it', profileId: 'pIt' }, { id: 'lost', profileId: 'gone' }]

	it('builds the first profile from account settings', () => {
		expect(buildDefaultProfile({ lang: 'it', rate: 1.5, withShuffle: false })).toMatchObject({
			name: 'Italian',
			lang: 'it',
			rate: 1.5,
			pitch: 1,
			withShuffle: false,
			showExamples: true
		})
	})

	it('builds a new profile with default settings', () => {
		expect(buildNewProfile({ name: ' Driving test ', lang: 'en' })).toMatchObject({ name: 'Driving test', lang: 'en', rate: 1 })
	})

	it('lists profiles by creation date', () => {
		expect(ids(profiles)).toEqual(['default', 'pIt'])
	})

	it('falls back to the first profile when the saved one is missing', () => {
		expect(resolveActiveProfileId(profiles, 'pIt')).toBe('pIt')
		expect(resolveActiveProfileId(profiles, 'gone')).toBe('default')
		expect(resolveActiveProfileId([], 'gone')).toBe(null)
	})

	it('shows each card in exactly one profile', () => {
		expect(ids(filterCardsByProfile(cards, profiles, 'default'))).toEqual(['old', 'en', 'lost'])
		expect(ids(filterCardsByProfile(cards, profiles, 'pIt'))).toEqual(['it'])
		expect(filterCardsByProfile(cards, profiles, null)).toEqual([])
	})

	it('never treats cards of an unknown profile as owned', () => {
		expect(ids(getCardsOwnedByProfile(cards, 'default'))).toEqual(['old', 'en'])
	})

	it('keeps the old session key for the default profile', () => {
		expect(sessionStorageKey('u', 'default')).toBe('processedCards_u')
		expect(sessionStorageKey('u', 'pIt')).toBe('processedCards_u_pIt')
	})
})
