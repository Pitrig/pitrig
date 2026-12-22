export const LIBRARY_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,47}$/

const MAXIMUM_ID_LENGTH = 48
const LETTER = /\p{L}/u
const LETTER_OUTSIDE_LATIN = /[^\P{L}\p{Script=Latin}\p{Script=Common}]/u

export function libraryIdFor(name: string): string | undefined {
  const slug = slugOf(name, MAXIMUM_ID_LENGTH)
  if (slug === '' ? LETTER.test(name) : LETTER_OUTSIDE_LATIN.test(name)) return hashedId(name)
  return LIBRARY_ID_PATTERN.test(slug) ? slug : undefined
}

function slugOf(name: string, length: number): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, length)
    .replace(/-+$/, '')
}

function hashedId(name: string): string {
  const hash = hashOf(name.normalize('NFC').trim().toLowerCase())
  const slug = slugOf(name, MAXIMUM_ID_LENGTH - hash.length - 1).replace(/^[_-]+/, '')
  return slug === '' ? hash : `${slug}-${hash}`
}

function hashOf(text: string): string {
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(text)) {
    hash = Math.imul(hash ^ byte, 0x01000193) >>> 0
  }
  return hash.toString(36)
}
