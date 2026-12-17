import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'

const HOME = homedir()

function homeForms(home: string): RegExp | undefined {
  if (home.length < 2) return undefined
  const urlPath = pathToFileURL(home).pathname
  const forms = new Set([
    home,
    home.split('\\').join('/'),
    process.platform === 'win32' ? urlPath.slice(1) : urlPath
  ])
  const escaped = [...forms]
    .sort((left, right) => right.length - left.length)
    .map((form) => form.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))
  return new RegExp(`(?:${escaped.join('|')})(?=[\\\\/]|$|[^\\w.-])`, 'gi')
}

const HOME_PATTERN = homeForms(HOME)

export function withoutHome(text: string): string {
  return HOME_PATTERN ? text.replace(HOME_PATTERN, '~') : text
}

export function scrubHome<T>(value: T): T {
  if (typeof value === 'string') return withoutHome(value) as T
  if (Array.isArray(value)) return value.map((item) => scrubHome(item)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, scrubHome(item)])
    ) as T
  }
  return value
}
