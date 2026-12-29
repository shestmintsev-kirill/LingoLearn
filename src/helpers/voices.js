// Joke voices of Apple and its old synthesizer that sounds like a robot.
// Some joke voices are called differently in the identifier: Wobble is Deranged there
const JUNK_VOICES = new Set([
	'Albert', 'BadNews', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Deranged', 'Fred', 'GoodNews', 'Hysterical', 'Jester', 'Junior',
	'Kathy', 'Organ', 'Princess', 'Ralph', 'Superstar', 'Trinoids', 'Whisper', 'Wobble', 'Zarvox',
	'Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley'
])

/** Safari translates names to the language of the device, but the identifier ends with the English one: com.apple.voice.compact.en-US.Samantha */
const getAppleName = ({ voiceURI }) => voiceURI?.match(/^com\.apple\.(?:voice|eloquence|speech)\..*?([^.]+)$/)?.[1]

export const getVoiceName = (voice) => {
	const name = getAppleName(voice)
	if (!name) return voice.name
	// The same voice may be there twice: the usual one and a better one downloaded by the user
	const [, quality] = voice.voiceURI.match(/\.(enhanced|premium)\./) ?? []
	return quality ? `${name} (${quality[0].toUpperCase()}${quality.slice(1)})` : name
}

/** Chrome adds the language to the name: "Eddy (English (US))" */
export const isJunkVoice = (voice) => {
	const name = getAppleName(voice) ?? voice.name.split(' (')[0]
	return JUNK_VOICES.has(name.replaceAll(' ', ''))
}
