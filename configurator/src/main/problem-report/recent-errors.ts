import { app, type WebContents } from 'electron'

import { withoutHome } from './home-folder'

const MAXIMUM_ERRORS = 50
const MAXIMUM_TEXT = 500

export type RecentErrorLevel = 'error' | 'warn'
export type RecentErrorSource = 'main' | 'window'

export interface RecentError {
  at: string
  level: RecentErrorLevel
  source: RecentErrorSource
  text: string
}

const recent: RecentError[] = []

export function recordError(level: RecentErrorLevel, source: RecentErrorSource, text: string): void {
  recent.push({
    at: new Date().toISOString(),
    level,
    source,
    text: withoutHome(text).slice(0, MAXIMUM_TEXT)
  })
  if (recent.length > MAXIMUM_ERRORS) recent.splice(0, recent.length - MAXIMUM_ERRORS)
}

export function recentErrors(): RecentError[] {
  return recent.map((entry) => ({ ...entry }))
}

export function watchWindowErrors(): void {
  app.on('web-contents-created', (_event, contents) => watchWindow(contents))
}

function watchWindow(contents: WebContents): void {
  contents.on('console-message', (event) => {
    if (event.level === 'error') recordError('error', 'window', event.message)
    else if (event.level === 'warning') recordError('warn', 'window', event.message)
  })
}
