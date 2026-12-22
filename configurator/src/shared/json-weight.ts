import { t } from './ui-text'

const MAXIMUM_DEPTH = 64
const CHARACTERS_PER_STEP = 64

export function jsonWeight(value: unknown, depth = 0): number {
  if (typeof value === 'string') return 1 + Math.floor(value.length / CHARACTERS_PER_STEP)
  if (typeof value !== 'object' || value === null) return 1
  if (depth >= MAXIMUM_DEPTH) throw new Error(t('share.file.damaged'))
  let weight = 1
  if (Array.isArray(value)) {
    for (const entry of value) weight += jsonWeight(entry, depth + 1)
    return weight
  }
  for (const [key, entry] of Object.entries(value)) {
    weight += Math.floor(key.length / CHARACTERS_PER_STEP) + jsonWeight(entry, depth + 1)
  }
  return weight
}
