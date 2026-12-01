const { defineConfig } = require('@vue/cli-service')
module.exports = defineConfig({
	transpileDependencies: ['quasar'],

	pwa: {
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
