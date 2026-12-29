export function dateFormats(timeZone) {
  const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone })
  const time = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone })
  return { formatDate: (value) => date.format(value), formatTime: (value) => time.format(value) }
}
