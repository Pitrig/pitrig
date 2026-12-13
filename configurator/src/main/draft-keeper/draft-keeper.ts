import { app } from 'electron'
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  DRAFT_RECOVERY_FILE,
  DRAFT_RECOVERY_TRIES_FILE,
  DRAFT_RECOVERY_UNREADABLE_FILE,
  DRAFT_RECOVERY_VERSION,
  type DraftKeeperRead,
  type KeptDraft,
  type KeptDraftRequest,
  type UnreadableDraft
} from '../../shared/draft-keeper'

let refusedDraftStays = false

function recoveryPath(): string {
  return join(app.getPath('userData'), DRAFT_RECOVERY_FILE)
}

function unreadablePath(): string {
  return join(app.getPath('userData'), DRAFT_RECOVERY_UNREADABLE_FILE)
}

function triesPath(): string {
  return join(app.getPath('userData'), DRAFT_RECOVERY_TRIES_FILE)
}

function countTry(): number {
  try {
    const tries = existsSync(triesPath()) ? Number(readFileSync(triesPath(), 'utf8')) || 0 : 0
    writeFileSync(triesPath(), String(tries + 1))
    return tries
  } catch (error) {
    console.error('[draft-keeper] could not count the try', error)
    return 0
  }
}

export function forgetTries(): void {
  try {
    rmSync(triesPath(), { force: true })
  } catch (error) {
    console.error('[draft-keeper] could not forget the tries', error)
  }
}

export function keepDraft(request: KeptDraftRequest): boolean {
  const path = recoveryPath()
  const temporary = `${path}.${process.pid}.tmp`
  const kept: KeptDraft = {
    version: DRAFT_RECOVERY_VERSION,
    savedAt: new Date().toISOString(),
    ...(request.fileName === undefined ? {} : { fileName: request.fileName }),
    configuration: request.configuration,
    ...(request.settings === undefined ? {} : { settings: request.settings })
  }
  try {
    writeFileSync(temporary, JSON.stringify(kept))
    renameSync(temporary, path)
    if (refusedDraftStays) forgetTries()
    refusedDraftStays = false
    return true
  } catch (error) {
    rmSync(temporary, { force: true })
    console.error('[draft-keeper] could not keep the draft', error)
    return false
  }
}

function parseKept(text: string): KeptDraft | undefined {
  const parsed: unknown = JSON.parse(text)
  if (typeof parsed !== 'object' || parsed === null) return undefined
  const { version, savedAt, fileName, configuration, settings } = parsed as Partial<KeptDraft>
  const sound =
    version === DRAFT_RECOVERY_VERSION &&
    typeof savedAt === 'string' &&
    !Number.isNaN(Date.parse(savedAt)) &&
    (fileName === undefined || typeof fileName === 'string') &&
    typeof configuration === 'object' &&
    configuration !== null
  return sound ? { version, savedAt, fileName, configuration, settings } : undefined
}

function setAside(): boolean {
  try {
    renameSync(recoveryPath(), unreadablePath())
    return true
  } catch (error) {
    console.error('[draft-keeper] could not rename the kept draft aside', error)
  }
  try {
    copyFileSync(recoveryPath(), unreadablePath())
    rmSync(recoveryPath())
    return true
  } catch (error) {
    console.error('[draft-keeper] could not set the kept draft aside', error)
    return false
  }
}

export function markUnreadable(): UnreadableDraft {
  const moved = setAside()
  if (moved) forgetTries()
  else refusedDraftStays = true
  return { kind: 'unreadable', setAside: moved, path: recoveryPath() }
}

export function survived(): void {
  if (!refusedDraftStays) forgetTries()
}

export function readKeptDraft(): DraftKeeperRead {
  if (!existsSync(recoveryPath())) return { kind: 'none' }
  try {
    const draft = parseKept(readFileSync(recoveryPath(), 'utf8'))
    if (draft) return { kind: 'draft', draft, tries: countTry() }
  } catch (error) {
    console.error('[draft-keeper] the kept draft is not readable', error)
  }
  return markUnreadable()
}

export function clearKeptDraft(): void {
  forgetTries()
  rmSync(recoveryPath(), { force: true })
  refusedDraftStays = false
}
