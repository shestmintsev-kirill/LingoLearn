import { fileURLToPath } from 'node:url'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import splash from './scripts/splash-screens.json' with { type: 'json' }

const APP_NAME = 'LingoLearn'
const THEME_COLOR = '#EDF4F4'
const resolvePath = (path) => fileURLToPath(new URL(path, import.meta.url))

const icon = (name, size, purpose = 'any') => ({
	src: `/img/icons/android-chrome-${name}${size}x${size}.png`,
	sizes: `${size}x${size}`,
	type: 'image/png',
	purpose
})

const headTag = (tag, attrs) => ({ tag, attrs, injectTo: 'head' })

/** Tags for the installed app: iOS takes the icon and the splash screens from the page, not from the manifest */
const appHeadTags = () => ({
	name: 'app-head-tags',
	transformIndexHtml: () => [
		headTag('link', { rel: 'icon', type: 'image/svg+xml', href: '/img/icons/favicon.svg' }),
		headTag('link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/img/icons/favicon-32x32.png' }),
		headTag('link', { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/img/icons/favicon-16x16.png' }),
		headTag('meta', { name: 'theme-color', content: THEME_COLOR }),
		headTag('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }),
		headTag('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }),
		headTag('meta', { name: 'apple-mobile-web-app-title', content: APP_NAME }),
		headTag('link', { rel: 'apple-touch-icon', href: '/img/icons/apple-touch-icon-180x180.png' }),
		...splash.splashScreens.flatMap(({ width, height, ratio }) =>
			['light', 'dark'].map((theme) =>
				headTag('link', {
					rel: 'apple-touch-startup-image',
					media:
						`screen and (device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio})` +
						` and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
					href: `/img/splash/${width}x${height}@${ratio}-${theme}.png`
				})
			)
		)
	]
})

export default defineConfig({
	envPrefix: 'VUE_APP_',
	resolve: { alias: { '@': resolvePath('./src') } },
	server: { port: 8080 },
	build: {
		chunkSizeWarningLimit: 1000,
		rolldownOptions: {
			output: {
				// Libraries change rarely, so an update of the app downloads only its own small file
				codeSplitting: {
					groups: [
						{ name: 'firebase', test: /node_modules[\\/](@?firebase|re2js|idb)[\\/]/, priority: 2 },
						{ name: 'libs', test: /node_modules[\\/]/, priority: 1 }
					]
				}
			}
		}
	},

	plugins: [
		vue({ template: { transformAssetUrls } }),
		quasar({ sassVariables: resolvePath('./src/styles/quasar.variables.scss') }),
		appHeadTags(),
		VitePWA({
			// The names stay the same as before Vite, so installed apps find the update
			filename: 'service-worker.js',
			manifestFilename: 'manifest.json',
			injectRegister: null, // see src/registerServiceWorker.js
			includeManifestIcons: false,
			manifest: {
				name: APP_NAME,
				short_name: APP_NAME,
				theme_color: THEME_COLOR,
				id: '/',
				start_url: '/',
				scope: '/',
				display: 'standalone',
				lang: 'en',
				description: 'Flashcards that help you remember words of a new language',
				categories: ['education'],
				orientation: 'portrait',
				background_color: THEME_COLOR,
				icons: [
					icon('', 192),
					icon('', 512),
					icon('maskable-', 192, 'maskable'),
					icon('maskable-', 512, 'maskable'),
					icon('monochrome-', 512, 'monochrome')
				],
				shortcuts: [
					{ name: 'Start learning', url: '/?page=Cards', icons: [icon('', 192)] },
					{ name: 'My cards', url: '/?page=Library', icons: [icon('', 192)] }
				]
			},
			workbox: {
				cacheId: 'english-class-pwa',
				globPatterns: ['index.html', 'assets/**/*', 'sw-skip-waiting.js'],
				maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
				skipWaiting: false,
				clientsClaim: true,
				importScripts: ['sw-skip-waiting.js'],
				// Any address opens the saved page, so the app starts offline
				navigateFallback: '/index.html',
				navigateFallbackDenylist: [/^\/__\//]
			}
		})
	],

	test: {
		environment: 'jsdom',
		include: ['tests/{unit,app}/**/*.spec.js'],
		setupFiles: ['tests/support/setup.js'],
		testTimeout: 30000 // the machines of GitHub Actions are slow
	}
})
