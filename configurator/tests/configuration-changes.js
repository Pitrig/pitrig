import { createHash } from 'node:crypto'

function keysOf(items) {
  const ids = items.map((item) => item?.id)
  const named = ids.every((id) => typeof id === 'string') && new Set(ids).size === ids.length
  return named ? ids.map((id) => `#${id}`) : items.map((_, index) => index)
}

function leaves(value, path = '', found = new Map()) {
  if (ArrayBuffer.isView(value)) return found.set(path, createHash('sha256').update(value).digest('hex'))
  if (value === null || typeof value !== 'object') return found.set(path, value)
  const keys = Array.isArray(value) ? keysOf(value) : Object.keys(value)
  if (Array.isArray(value) && typeof keys[0] === 'string') found.set(`${path}#order`, keys)
  Object.values(value).forEach((inner, index) => leaves(inner, path ? `${path}.${keys[index]}` : `${keys[index]}`, found))
  return found
}

function sameOrder(before, after) {
  const kept = (ids, others) => ids.filter((id) => others.includes(id)).join('\n')
  return Array.isArray(after) && kept(before, after) === kept(after, before)
}

export function changes(before, after) {
  const now = leaves(after)
  return [...leaves(before)]
    .filter(([path, value]) => (Array.isArray(value) ? !sameOrder(value, now.get(path)) : now.get(path) !== value))
    .map(([path, value]) => `${path}: ${JSON.stringify(value)} became ${JSON.stringify(now.get(path))}`)
}
