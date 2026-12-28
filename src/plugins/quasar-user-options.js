import '@/styles/quasar.scss'
import '@fontsource-variable/onest'
import iconSet from 'quasar/icon-set/svg-material-symbols-rounded'
import { Notify, Loading, Dialog, Dark } from 'quasar'
import { getInitialDarkMode } from '@/services/theme'

// To be used on app.use(Quasar, { ... })
export default {
	config: { dark: getInitialDarkMode() },
	plugins: { Notify, Loading, Dialog, Dark },
	iconSet
}
