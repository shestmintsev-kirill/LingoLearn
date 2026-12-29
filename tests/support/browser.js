/** Parts of the browser that jsdom does not have */

export const voices = [
	{ name: 'Anna', lang: 'en-GB' },
	{ name: 'Bob', lang: 'en-US' },
	{ name: 'Carla', lang: 'it-IT' },
	{ name: 'Dario', lang: 'it-IT' },
	{ name: 'Elise', lang: 'fr-FR' },
	{ name: 'Franz', lang: 'de-DE' },
	{ name: 'Gloria', lang: 'es-ES' }
]

/** Texts read aloud, the last one is being read until it is stopped */
export const spoken = []

class FakeUtterance extends EventTarget {
	constructor(text) {
		super()
		this.text = text
	}
}

let currentUtterance = null
const finish = () => {
	const utterance = currentUtterance
	currentUtterance = null
	utterance?.onend?.()
}

/** The voice breaks off, for example without a connection */
export const breakSpeaking = () => {
	const utterance = currentUtterance
	currentUtterance = null
	utterance.onerror({ error: 'network' })
}

window.SpeechSynthesisUtterance = FakeUtterance
window.speechSynthesis = {
	getVoices: () => voices,
	speak(utterance) {
		currentUtterance = utterance
		spoken.push({ text: utterance.text, voice: utterance.voice?.name, rate: utterance.rate })
		utterance.onstart?.()
	},
	cancel: finish,
	pause() {},
	resume() {}
}

window.matchMedia = (query) => ({
	matches: false,
	media: query,
	addEventListener() {},
	removeEventListener() {},
	addListener() {},
	removeListener() {}
})
class FakeObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}
window.IntersectionObserver = FakeObserver
window.ResizeObserver = FakeObserver
window.scrollTo = () => {}
Element.prototype.scrollTo = () => {}
