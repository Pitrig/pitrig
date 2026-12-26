import { trimToBytes } from './value-format'

const SUFFIX_BYTES = 3
const LAST_SUFFIX = 99

function firstFree(taken: readonly string[], wanted: string): string {
  if (!taken.includes(wanted)) return wanted
  for (let suffix = 2; suffix <= LAST_SUFFIX; ++suffix) {
    const candidate = `${wanted} ${suffix}`
    if (!taken.includes(candidate)) return candidate
  }
  return `${wanted} ${Date.now()}`
}

export function freeName(taken: readonly string[], wanted: string, bytes: number): string {
  const name = firstFree(taken, wanted)
  if (trimToBytes(name, bytes) === name) return name
  const shorter = trimToBytes(wanted, bytes - SUFFIX_BYTES)
  return trimToBytes(firstFree(taken, shorter), bytes)
}
