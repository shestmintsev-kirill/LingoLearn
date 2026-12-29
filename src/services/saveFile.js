import { reportError } from '@/services/errorReport'

const download = (file) => {
	const url = URL.createObjectURL(file)
	const link = document.createElement('a')
	link.href = url
	link.download = file.name
	link.click()
	setTimeout(() => URL.revokeObjectURL(url), 60 * 1000) // the browser may still be reading it
}

/**
 * Phones get the share sheet where it is supported: an installed iOS app has no downloads list.
 * Resolves to 'shared', 'downloaded' or 'cancelled'.
 */
export const saveFile = async (file, { preferShare = false } = {}) => {
	if (preferShare && navigator.canShare?.({ files: [file] })) {
		try {
			await navigator.share({ files: [file] })
			return 'shared'
		} catch (error) {
			if (error.name === 'AbortError') return 'cancelled'
			reportError(error, 'file.share')
		}
	}
	download(file)
	return 'downloaded'
}
