const { defineConfig } = require('@vue/cli-service')
module.exports = defineConfig({
	transpileDependencies: ['quasar'],

	pwa: {
		themeColor: '#EDF4F4',
		manifestOptions: {
			background_color: '#EDF4F4'
		},
		workboxOptions: {
			skipWaiting: false,
			clientsClaim: true,
			importScripts: ['sw-skip-waiting.js']
		}
	},

	pluginOptions: {
		quasar: {
			importStrategy: 'kebab',
			rtlSupport: false
		}
	}
})
