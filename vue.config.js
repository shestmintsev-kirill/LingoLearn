const { defineConfig } = require('@vue/cli-service')
const { splashScreens } = require('./scripts/splash-screens.json')

const APP_NAME = 'LingoLearn'
const icon = (name, size, purpose = 'any') => ({
	src: `/img/icons/android-chrome-${name}${size}x${size}.png`,
	sizes: `${size}x${size}`,
	type: 'image/png',
	purpose
})

module.exports = defineConfig({
	transpileDependencies: ['quasar', 'ts-fsrs'],

	chainWebpack: (config) => {
		config.plugin('html').tap(([options]) => [{ ...options, title: APP_NAME, splashScreens }])
	},

	pwa: {
		name: APP_NAME,
		themeColor: '#EDF4F4',
		msTileColor: null,
		appleMobileWebAppCapable: 'yes',
		iconPaths: {
			appleTouchIcon: 'img/icons/apple-touch-icon-180x180.png',
			maskIcon: null,
			msTileImage: null
		},
		manifestOptions: {
			id: '/',
			start_url: '/',
			scope: '/',
			lang: 'en',
			description: 'Flashcards that help you remember words of a new language',
			categories: ['education'],
			orientation: 'portrait',
			background_color: '#EDF4F4',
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
		workboxOptions: {
			skipWaiting: false,
			clientsClaim: true,
			importScripts: ['sw-skip-waiting.js'],
			// Any address opens the saved page, so the app starts offline
			navigateFallback: '/index.html',
			navigateFallbackDenylist: [/^\/__\//],
			// The first four are the defaults of the plugin
			exclude: [/\.map$/, /img\/icons\//, /favicon\.ico$/, /^manifest.*\.js?$/, /img\/splash\//, /robots\.txt$/]
		}
	},

	pluginOptions: {
		quasar: {
			importStrategy: 'kebab',
			rtlSupport: false
		}
	}
})
