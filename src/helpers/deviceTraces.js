/** Everything the app remembers on the device about one user: sessions, the topic and the size of a session */
export const clearDeviceTraces = (uid) => {
	Object.keys(localStorage)
		.filter((key) => key.split('_')[1] === uid)
		.forEach((key) => localStorage.removeItem(key))
}
