import { defineConfig } from 'vitest/config'

// Runs against the Firestore emulator, see "test:rules" in package.json
export default defineConfig({
	test: { include: ['tests/rules/**/*.spec.js'], testTimeout: 30000, hookTimeout: 30000 }
})
