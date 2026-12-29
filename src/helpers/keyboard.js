const MAX_WAIT_MS = 1500

/**
 * iOS opens the keyboard only for a focus made during a tap. Call it in the handler of the tap
 * when the real input comes later: an invisible one holds the keyboard until then
 */
export const holdKeyboard = () => {
	const input = document.createElement('input')
	input.tabIndex = -1
	input.setAttribute('aria-hidden', 'true')
	// Not hidden, or it could not be focused. 16px: iOS zooms into smaller fonts
	input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;font-size:16px;opacity:0;pointer-events:none'
	const remove = () => input.remove()
	input.addEventListener('blur', remove, { once: true })
	setTimeout(remove, MAX_WAIT_MS)
	document.body.append(input)
	input.focus({ preventScroll: true })
}
