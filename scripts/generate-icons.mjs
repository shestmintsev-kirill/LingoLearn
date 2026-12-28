// Renders app icons and iOS splash screens from the drawing below.
// Run: node scripts/generate-icons.mjs (needs Google Chrome; set CHROME to its path if it is not found)
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url))
const { splashScreens } = JSON.parse(readFileSync(new URL('./splash-screens.json', import.meta.url)))

const COLORS = { sea: '#0a4c57', seaSoft: '#2b7885', sun: '#ffc83d', ink: '#2b2100', page: '#edf4f4', pageDark: '#0e191c' }

const card = (angle, fill, content = '') =>
	`<g transform="rotate(${angle} 256 430)"><rect x="162" y="118" width="188" height="262" rx="38" fill="${fill}"/>${content}</g>`

// A speech bubble cut out of the top card: words and speaking
const bubble = (fill) =>
	`<path fill="${fill}" d="M218 196h76a26 26 0 0 1 26 26v44a26 26 0 0 1-26 26h-30l-28 28a6 6 0 0 1-10-4v-24h-8a26 26 0 0 1-26-26v-44a26 26 0 0 1 26-26z"/>`

const deck = card(-20, COLORS.seaSoft) + card(-4, '#ffffff') + card(13, COLORS.sun, bubble(COLORS.ink))
const monochromeDeck =
	'<mask id="m"><rect width="512" height="512" fill="#fff"/>' +
	`<g transform="rotate(13 256 430)"><rect x="150" y="106" width="212" height="286" rx="48" fill="#000"/></g></mask>` +
	`<g mask="url(#m)">${card(-14, '#fff')}</g>` +
	`<mask id="b"><rect width="512" height="512" fill="#fff"/><g transform="rotate(13 256 430)">${bubble('#000')}</g></mask>` +
	`<g mask="url(#b)">${card(13, '#fff')}</g>`

const place = (content, scale) => `<g transform="translate(256 256) scale(${scale}) translate(-239 -258)">${content}</g>`
const svg = (content, { background = '', size = '100%' } = {}) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">${background}${content}</svg>`

const square = `<rect width="512" height="512" fill="${COLORS.sea}"/>`
const rounded = `<rect width="512" height="512" rx="116" fill="${COLORS.sea}"/>`

const full = svg(place(deck, 1.12), { background: square }) // the system cuts the corners
const favicon = svg(place(deck, 1.16), { background: rounded })
const maskable = svg(place(deck, 0.92), { background: square }) // fits the safe circle of 80%
const monochrome = svg(place(monochromeDeck, 0.92))

const profile = mkdtempSync(join(tmpdir(), 'icons-'))
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'])

try {
	const browserUrl = await new Promise((resolve, reject) => {
		chrome.on('error', reject)
		chrome.stderr.on('data', (data) => {
			const match = String(data).match(/ws:\/\/\S+/)
			if (match) resolve(new URL(match[0]))
		})
	})
	const [page] = (await (await fetch(`http://${browserUrl.host}/json`)).json()).filter(({ type }) => type === 'page')
	const socket = new WebSocket(page.webSocketDebuggerUrl)
	await new Promise((resolve) => socket.addEventListener('open', resolve))

	const pending = new Map()
	let lastId = 0
	socket.addEventListener('message', ({ data }) => {
		const { id, result } = JSON.parse(data)
		pending.get(id)?.(result)
	})
	const send = (method, params = {}) =>
		new Promise((resolve) => {
			lastId += 1
			pending.set(lastId, resolve)
			socket.send(JSON.stringify({ id: lastId, method, params }))
		})

	const { frameTree } = await send('Page.getFrameTree')
	await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
	const render = async (width, height, body) => {
		await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
		const html = `<style>*{margin:0}body{display:grid;place-items:center;height:100vh;overflow:hidden}</style>${body}`
		await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html })
		const { data } = await send('Page.captureScreenshot', { format: 'png' })
		return Buffer.from(data, 'base64')
	}

	const icons = join(PUBLIC, 'img/icons')
	const splash = join(PUBLIC, 'img/splash')
	mkdirSync(icons, { recursive: true })
	mkdirSync(splash, { recursive: true })

	const files = [
		['android-chrome-192x192', 192, favicon],
		['android-chrome-512x512', 512, favicon],
		['android-chrome-maskable-192x192', 192, maskable],
		['android-chrome-maskable-512x512', 512, maskable],
		['android-chrome-monochrome-512x512', 512, monochrome],
		['apple-touch-icon-180x180', 180, full],
		['favicon-32x32', 32, favicon],
		['favicon-16x16', 16, favicon]
	]
	for (const [name, size, image] of files) writeFileSync(join(icons, `${name}.png`), await render(size, size, image))
	writeFileSync(join(icons, 'favicon.svg'), favicon)

	// ICO is a 22 byte header followed by the PNG
	const png = await render(48, 48, favicon)
	const header = Buffer.alloc(22)
	header.writeUInt16LE(1, 2)
	header.writeUInt16LE(1, 4)
	header.writeUInt8(48, 6)
	header.writeUInt8(48, 7)
	header.writeUInt16LE(1, 10)
	header.writeUInt16LE(32, 12)
	header.writeUInt32LE(png.length, 14)
	header.writeUInt32LE(22, 18)
	writeFileSync(join(PUBLIC, 'favicon.ico'), Buffer.concat([header, png]))

	for (const { width, height, ratio } of splashScreens) {
		for (const [theme, color] of [['light', COLORS.page], ['dark', COLORS.pageDark]]) {
			const logo = `<style>body{background:${color}}</style>${svg(place(deck, 1.16), { background: rounded, size: `${120 * ratio}px` })}`
			writeFileSync(join(splash, `${width}x${height}@${ratio}-${theme}.png`), await render(width * ratio, height * ratio, logo))
		}
	}
	socket.close()
} finally {
	const closed = new Promise((resolve) => chrome.on('exit', resolve))
	chrome.kill()
	await closed
	rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
}
