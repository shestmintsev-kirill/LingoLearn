import { defineStore } from 'pinia'
import { computed } from 'vue'

export const useAppStore = defineStore('app', () => {
	// Chrome and Firefox on iOS also have "Safari" in their name
	const isSafari = /safari/i.test(navigator.userAgent) && !/chrome|chromium|crios|firefox|fxios/i.test(navigator.userAgent)
	const isPwa = computed(() => Boolean(navigator.standalone) || window.matchMedia('(display-mode: standalone)').matches)
	const isMobileDevice = computed(() => navigator.userAgentData?.mobile ?? /Mobi/i.test(navigator.userAgent)) // Safari has no userAgentData

	return { isSafari, isPwa, isMobileDevice }
})
