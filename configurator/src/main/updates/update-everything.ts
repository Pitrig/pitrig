import { app } from 'electron'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { UpdateEverythingStart } from '../../shared/app-updates'

const ARGUMENT = '--update-everything'
const RESUME_WITHIN_MS = 30 * 60 * 1000

let requested = process.argv.includes(ARGUMENT)

export function asksToUpdateEverything(argv: readonly string[]): boolean {
  return argv.includes(ARGUMENT)
}

export function requestUpdateEverything(): void {
  requested = true
}

export function rememberUpdateEverything(): boolean {
  try {
    writeFileSync(resumeFile(), JSON.stringify({ from: app.getVersion(), at: Date.now() }))
    return true
  } catch {
    return false
  }
}

export function forgetUpdateEverything(): void {
  rmSync(resumeFile(), { force: true })
}

export function takeUpdateEverything(): UpdateEverythingStart | undefined {
  const from = resumedFrom()
  const asked = requested
  requested = false
  if (from !== undefined) return { resumed: true, installed: from !== app.getVersion() }
  return asked ? { resumed: false, installed: false } : undefined
}

function resumedFrom(): string | undefined {
  try {
    const kept = JSON.parse(readFileSync(resumeFile(), 'utf8')) as { from?: unknown; at?: unknown }
    forgetUpdateEverything()
    if (typeof kept.from !== 'string' || typeof kept.at !== 'number') return undefined
    return Date.now() - kept.at < RESUME_WITHIN_MS ? kept.from : undefined
  } catch {
    return undefined
  }
}

function resumeFile(): string {
  return join(app.getPath('userData'), 'update-everything.json')
}
