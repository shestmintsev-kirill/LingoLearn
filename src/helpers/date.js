/** '2026-12-29' by the clock of the device */
export const formatDate = (date) => {
	const pad = (number) => String(number).padStart(2, '0')
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
