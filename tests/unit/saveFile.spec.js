import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveFile } from '@/services/saveFile'

const file = new File(['{}'], 'cards.json', { type: 'application/json' })

describe('saveFile', () => {
	let download
	const stubShare = (share, canShare = () => true) => vi.stubGlobal('navigator', { share, canShare })

	beforeEach(() => {
		vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
		download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function() {
			expect(this.download).toBe('cards.json')
		})
	})

	it('downloads on a computer even if sharing is possible', async () => {
		const share = vi.fn()
		stubShare(share)
		expect(await saveFile(file)).toBe('downloaded')
		expect(download).toHaveBeenCalledOnce()
		expect(share).not.toHaveBeenCalled()
	})

	it('shares on a phone', async () => {
		const share = vi.fn()
		stubShare(share)
		expect(await saveFile(file, { preferShare: true })).toBe('shared')
		expect(share).toHaveBeenCalledWith({ files: [file] })
		expect(download).not.toHaveBeenCalled()
	})

	it('does nothing more when the user closes the share sheet', async () => {
		stubShare(vi.fn().mockRejectedValue(new DOMException('', 'AbortError')))
		expect(await saveFile(file, { preferShare: true })).toBe('cancelled')
		expect(download).not.toHaveBeenCalled()
	})

	it('downloads when the phone cannot share the file', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		stubShare(vi.fn(), () => false)
		expect(await saveFile(file, { preferShare: true })).toBe('downloaded')
		stubShare(vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError')))
		expect(await saveFile(file, { preferShare: true })).toBe('downloaded')
		expect(download).toHaveBeenCalledTimes(2)
	})
})
