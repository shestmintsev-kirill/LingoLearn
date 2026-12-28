import { Dark } from 'quasar'

const STORAGE_KEY = 'theme'
const PAGE_COLORS = { light: '#EDF4F4', dark: '#0E191C' }

/** 'auto' follows the system; Dark expects true / false / 'auto' */
const toDarkMode = (theme) => (theme === 'auto' ? 'auto' : theme === 'dark')

export const themeOptions = [
	{ label: 'System', value: 'auto' },
	{ label: 'Light', value: 'light' },
	{ label: 'Dark', value: 'dark' }
]

export const getSavedTheme = () => {
	const saved = localStorage.getItem(STORAGE_KEY)
	return themeOptions.some(({ value }) => value === saved) ? saved : 'auto'
}

export const getInitialDarkMode = () => toDarkMode(getSavedTheme())

export const setTheme = (theme) => {
	localStorage.setItem(STORAGE_KEY, theme)
	Dark.set(toDarkMode(theme))
}

/** Colors the browser and status bar area to match the page */
export const syncThemeColor = (isDark) => {
	const color = isDark ? PAGE_COLORS.dark : PAGE_COLORS.light
	document.documentElement.style.background = color
	document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
	document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
		meta.content = color
	})
}
