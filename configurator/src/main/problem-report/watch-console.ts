import { format } from 'node:util'

import { recordError } from './recent-errors'

const { error, warn } = console
console.error = (...values: unknown[]): void => {
  recordError('error', 'main', format(...values))
  error(...values)
}
console.warn = (...values: unknown[]): void => {
  recordError('warn', 'main', format(...values))
  warn(...values)
}
