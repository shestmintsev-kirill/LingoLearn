/**
 * Firestore in memory, stands in for 'firebase/firestore' in every test (see setup.js).
 * Behaves like the real one where the app depends on it: a write is seen locally at once, while its promise waits for the server.
 */
const DELETED = Symbol('deleteField')
class Increment {
	constructor(by) {
		this.by = by
	}
}
const MAX_BATCH_SIZE = 500

let docs
let cachedPaths
let listeners
let isOnline
let waitingForServer
let isTerminated
let deniedPaths
let lastId = 0

const isPlainObject = (value) => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype
const clone = (value) => (isPlainObject(value) ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)])) : value)

const assertSupported = (data) => {
	Object.entries(data).forEach(([key, value]) => {
		if (value === undefined) throw new Error(`Unsupported field value: undefined (found in field ${key})`)
		if (isPlainObject(value)) assertSupported(value)
	})
}

const mergeInto = (target, patch) => {
	Object.entries(patch).forEach(([key, value]) => {
		if (value instanceof Increment) target[key] = (typeof target[key] === 'number' ? target[key] : 0) + value.by
		else target[key] = isPlainObject(value) ? mergeInto(isPlainObject(target[key]) ? target[key] : {}, value) : clone(value)
	})
	return target
}

const makeSnapshot = (path) => ({
	ref: { path },
	id: path.split('/').at(-1),
	exists: () => docs.has(path),
	data: () => clone(docs.get(path)),
	metadata: { fromCache: !isOnline }
})
const makeQuerySnapshot = ({ path }) => {
	const found = [...docs.keys()].filter((key) => key.slice(0, key.lastIndexOf('/')) === path).map(makeSnapshot)
	return { docs: found, size: found.length, empty: !found.length, metadata: { fromCache: !isOnline } }
}

const notify = () => listeners.forEach((listener) => listener())

const waitForServer = () => (isOnline ? Promise.resolve() : new Promise((resolve) => waitingForServer.push(resolve)))
const assertOnline = () => {
	if (!isOnline) throw Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' })
}

const makeDeniedError = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' })

const setOperation = ({ path }, data, { merge = false } = {}) => {
	assertSupported(data)
	return () => {
		docs.set(path, merge ? mergeInto(docs.get(path) ?? {}, data) : clone(data))
		cachedPaths.add(path)
	}
}
const updateOperation = ({ path }, data) => {
	assertSupported(data)
	return () => {
		if (deniedPaths.has(path)) throw makeDeniedError()
		if (!docs.has(path)) throw Object.assign(new Error(`No document to update: ${path}`), { code: 'not-found' })
		Object.entries(data).forEach(([field, value]) => {
			const keys = field.split('.')
			const last = keys.pop()
			const target = keys.reduce((object, key) => (object[key] ??= {}), docs.get(path))
			if (value === DELETED) delete target[last]
			else target[last] = clone(value)
		})
	}
}
const deleteOperation =
	({ path }) =>
	() =>
		docs.delete(path)

const commit = async (operations) => {
	operations.forEach((run) => run())
	notify()
	await waitForServer()
}

// What the app imports

export const collection = (db, ...segments) => ({ path: segments.join('/') })
export const doc = (parent, ...segments) => {
	const path = parent.path ? [parent.path, segments[0] ?? `auto${++lastId}`].join('/') : segments.join('/')
	return { path, id: path.split('/').at(-1) }
}

export const setDoc = async (ref, data, options) => commit([setOperation(ref, data, options)])
export const updateDoc = async (ref, data) => commit([updateOperation(ref, data)])
export const deleteDoc = async (ref) => commit([deleteOperation(ref)])
export const deleteField = () => DELETED
export const increment = (by) => new Increment(by)
export const addDoc = async (parent, data) => {
	const ref = doc(parent)
	await setDoc(ref, data)
	return ref
}
export const writeBatch = () => {
	const operations = []
	return {
		set: (...args) => operations.push(setOperation(...args)),
		update: (...args) => operations.push(updateOperation(...args)),
		delete: (...args) => operations.push(deleteOperation(...args)),
		commit: async () => {
			if (operations.length > MAX_BATCH_SIZE) throw new Error(`maximum ${MAX_BATCH_SIZE} writes allowed per request`)
			await commit(operations)
		}
	}
}

export const getDocFromCache = async ({ path }) => {
	if (!cachedPaths.has(path)) throw Object.assign(new Error('Failed to get document from cache.'), { code: 'unavailable' })
	return makeSnapshot(path)
}
export const getDocFromServer = async ({ path }) => {
	assertOnline()
	if (deniedPaths.has(path)) throw makeDeniedError()
	cachedPaths.add(path)
	return makeSnapshot(path)
}
export const getDoc = (ref) => (isOnline ? getDocFromServer(ref) : getDocFromCache(ref))
export const getDocsFromServer = async (ref) => {
	assertOnline()
	return makeQuerySnapshot(ref)
}
export const onSnapshot = (ref, onNext, onError) => {
	const isDocument = ref.path.split('/').length % 2 === 0
	let lastSeen = null
	const listener = () => {
		if (deniedPaths.has(ref.path)) {
			listeners.delete(listener) // the real one never comes back after an error either
			onError?.(makeDeniedError())
			return
		}
		const snapshot = isDocument ? makeSnapshot(ref.path) : makeQuerySnapshot(ref)
		const seen = JSON.stringify(isDocument ? [snapshot.data()] : snapshot.docs.map((snap) => [snap.id, snap.data()]))
		if (seen === lastSeen) return
		lastSeen = seen
		onNext(snapshot)
	}
	listeners.add(listener)
	queueMicrotask(() => listeners.has(listener) && listener())
	return () => listeners.delete(listener)
}

export const waitForPendingWrites = () => waitForServer()
export const terminate = async () => {
	isTerminated = true
}
export const clearIndexedDbPersistence = async () => {
	if (!isTerminated) throw new Error('Persistence can only be cleared after the instance is terminated')
	cachedPaths.clear()
}

// What the tests use

export const fakeDb = {
	reset() {
		docs = new Map()
		cachedPaths = new Set()
		listeners = new Set()
		isOnline = true
		waitingForServer = []
		isTerminated = false
		deniedPaths = new Set()
	},
	/** { 'settings/u1': {…} }. isCached: the device has already loaded it before */
	seed(data, { isCached = true } = {}) {
		Object.entries(data).forEach(([path, value]) => {
			docs.set(path, clone(value))
			if (isCached) cachedPaths.add(path)
		})
		notify()
	},
	read: (path) => clone(docs.get(path)),
	/** Documents of a collection with their ids */
	list: (path) => makeQuerySnapshot({ path }).docs.map((snap) => ({ id: snap.id, ...snap.data() })),
	remove(path) {
		docs.delete(path)
		notify()
	},
	/** The server refuses to send this document or collection, and to update the document */
	deny(path) {
		deniedPaths.add(path)
		notify()
	},
	allow: (path) => deniedPaths.delete(path),
	isCached: (path) => cachedPaths.has(path),
	setOnline(value) {
		isOnline = value
		if (value) waitingForServer.splice(0).forEach((resolve) => resolve())
	}
}
fakeDb.reset()
