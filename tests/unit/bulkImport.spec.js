import { describe, expect, it } from 'vitest'
import { parseBulkWordsJson } from '@/helpers/bulkImport'

describe('parseBulkWordsJson', () => {
	it('returns empty items for blank input', () => {
		expect(parseBulkWordsJson('   ')).toEqual({ items: [], error: null })
	})

	it('returns error for invalid JSON', () => {
		expect(parseBulkWordsJson('{broken').error).toBe('Invalid JSON format')
	})

	it('parses array and flags duplicates', () => {
		const raw = JSON.stringify([
			{ word: 'Apple', translate: 'яблоко' },
			{ word: 'apple', translate: 'дубликат' },
			{ word: 'run', translate: '' }
		])
		const { items, error } = parseBulkWordsJson(raw, [{ word: 'dog' }])

		expect(error).toBeNull()
		expect(items[0]).toMatchObject({ word: 'Apple', isValid: true, isDuplicate: false, selected: true })
		expect(items[1].isDuplicate).toBe(true)
		expect(items[1].selected).toBe(false)
		expect(items[2].isValid).toBe(false)
	})

	it('recognizes a saved word with spaces around it', () => {
		const raw = JSON.stringify([{ word: 'odd/weird ', translate: 'странный' }])
		expect(parseBulkWordsJson(raw, [{ word: 'Odd/weird ' }]).items[0].isDuplicate).toBe(true)
		expect(parseBulkWordsJson(raw, [{ word: ' odd/weird' }]).items[0].isDuplicate).toBe(true)
	})

	it('supports { words: [...] } wrapper', () => {
		const raw = JSON.stringify({ words: [{ word: 'hi', translate: 'привет' }] })
		const { items, error } = parseBulkWordsJson(raw)
		expect(error).toBeNull()
		expect(items).toHaveLength(1)
	})
})