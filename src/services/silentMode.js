// iOS plays speech as a ringtone: with silent mode on nothing is heard, and a page cannot find that out.
// Media is heard anyway, so before speaking the page asks for the sound of a player and plays a moment of silence.
// The session type alone is reported not to be enough. A simulator has no silent mode, check changes on a device

const SAMPLE_RATE = 8000
const SAMPLES = 400 // 0.05 s

const isAppleTouchDevice = () =>
	/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) // iPad calls itself a Mac

/** A WAV file: 8 bit, mono */
const buildSilence = () => {
	const bytes = new Uint8Array(44 + SAMPLES).fill(128)
	const view = new DataView(bytes.buffer)
	const writeText = (offset, text) => [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)))
	writeText(0, 'RIFF')
	view.setUint32(4, 36 + SAMPLES, true)
	writeText(8, 'WAVEfmt ')
	view.setUint32(16, 16, true)
	view.setUint16(20, 1, true)
	view.setUint16(22, 1, true)
	view.setUint32(24, SAMPLE_RATE, true)
	view.setUint32(28, SAMPLE_RATE, true)
	view.setUint16(32, 1, true)
	view.setUint16(34, 8, true)
	writeText(36, 'data')
	view.setUint32(40, SAMPLES, true)
	return new Blob([bytes], { type: 'audio/wav' })
}

let silence = null

/** Call it right in the handler of a tap: iOS does not start audio later */
export const allowSoundInSilentMode = () => {
	if (!isAppleTouchDevice()) return
	try {
		if (navigator.audioSession) navigator.audioSession.type = 'playback'
		silence ??= new Audio(URL.createObjectURL(buildSilence()))
		silence.play()?.catch(() => {})
	} catch {
		// The speech itself must work anyway
	}
}
