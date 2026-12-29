const MAX_LENGTH = 80
const ACCENTS = /[\u0300-\u036f]/g
const SEPARATORS = /[^\p{L}\p{M}\p{N}]+/gu
const EDGES = /^-+|-+$/g

export function addressFrom(title) {
  const words = title.normalize('NFD').replace(ACCENTS, '').normalize('NFC').toLowerCase()
  const address = [...words.replace(SEPARATORS, '-').replace(EDGES, '')].slice(0, MAX_LENGTH).join('')
  return address.replace(EDGES, '') || 'post'
}
