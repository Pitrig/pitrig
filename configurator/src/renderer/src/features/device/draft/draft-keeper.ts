import type { DeviceConfiguration } from '@shared/device'
import type { DraftOwner } from '@shared/draft-keeper'
import type { TemplateOption } from '@shared/template-parts'
import { t } from '@shared/ui-text'
import {
  settingsForSave,
  useTemplateSettingsStore
} from '@/features/configuration/editor/template-settings'
import { dashboardForSave } from '@/features/configuration/editor/template-settings-focus'
import { clearNotice, showNotice } from '@/features/notices/notice-store'
import { useBoardSyncStore } from '../save/board-sync-store'
import { watchDraftChanges } from './draft-replaced'
import { useDraftStore } from './draft-store'
import { surviveOpenings } from './open-kept-draft'
import { hasWorkToKeep } from './unsaved-work'

const KEEP_DELAY_MS = 1000
const FAILED_SOURCE = 'draft-keep-failed'

interface Work {
  configuration: DeviceConfiguration
  fileName?: string
  options: TemplateOption[]
  settings: ReturnType<typeof settingsForSave>
  seen?: string
}

export type WorkSource = 'memory' | 'file' | { movedFrom: DraftOwner }

const files = new Map<DraftOwner, Work | undefined>()
const unwritten = new Map<DraftOwner, Work>()
let owner: DraftOwner
let keeping = false
let timer: ReturnType<typeof setTimeout> | undefined

function currentWork(): Work | undefined {
  const configuration = dashboardForSave()
  if (!configuration) return undefined
  const { options } = useTemplateSettingsStore.getState()
  const { seen } = useBoardSyncStore.getState()
  const fileName = useDraftStore.getState().draftFileName
  return { configuration, fileName, options, settings: settingsForSave(), seen }
}

function workToKeep(): Work | undefined {
  const work = hasWorkToKeep() ? currentWork() : undefined
  const inFile = files.get(owner)
  const kept =
    work?.configuration === inFile?.configuration &&
    work?.fileName === inFile?.fileName &&
    work?.options === inFile?.options &&
    work?.seen === inFile?.seen
  return kept ? undefined : work
}

function keep(work: Work, now: boolean, board = owner): void {
  files.set(board, work)
  unwritten.delete(board)
  const { configuration, fileName, settings, seen } = work
  const request = { board, configuration, fileName, settings, seen }
  const report = (kept: boolean): void => reportKept(board, work, kept)
  if (now) report(window.pitrig.draftKeeper.keepNow(request))
  else window.pitrig.draftKeeper.keep(request).then(report, () => report(false))
}

function reportKept(board: DraftOwner, work: Work, kept: boolean): void {
  if (kept) {
    if (unwritten.size === 0) clearNotice(FAILED_SOURCE)
    keepUnwritten(false)
    return
  }
  if (files.get(board) !== work) return
  files.set(board, undefined)
  unwritten.set(board, work)
  showNotice({
    source: FAILED_SOURCE,
    kind: 'error',
    title: t('draft.keepFailed.title'),
    detail: t('draft.keepFailed.detail')
  })
}

function keepUnwritten(now: boolean): void {
  for (const [board, work] of [...unwritten]) keep(work, now, board)
}

function stopTimer(): boolean {
  const pending = timer !== undefined
  clearTimeout(timer)
  timer = undefined
  return pending
}

function keepSoon(): void {
  stopTimer()
  timer = setTimeout(() => {
    timer = undefined
    const work = workToKeep()
    if (work) keep(work, false)
  }, KEEP_DELAY_MS)
}

function settle(): void {
  if (!keeping) return
  if (hasWorkToKeep()) {
    keepSoon()
    return
  }
  stopTimer()
  forget(owner)
}

function forget(board: DraftOwner): void {
  if (unwritten.delete(board) && unwritten.size === 0) clearNotice(FAILED_SOURCE)
  if (!files.delete(board)) return
  void window.pitrig.draftKeeper.clear(board).catch(() => undefined)
}

export function flushKeptDraft(): void {
  const work = stopTimer() ? workToKeep() : undefined
  if (work) keep(work, true)
}

export function noteKeptFile(board: DraftOwner): void {
  files.set(board, undefined)
}

export function leaveKeptFile(board: DraftOwner): void {
  files.delete(board)
}

export function pauseKeeping(): void {
  flushKeptDraft()
  keeping = false
}

export function keepWorkOf(next: DraftOwner, source: WorkSource): void {
  owner = next
  keeping = true
  if (source === 'file') files.set(next, currentWork())
  if (typeof source === 'object') moveFile(source.movedFrom)
  settle()
}

function moveFile(from: DraftOwner): void {
  const work = workToKeep()
  if (work) keep(work, true)
  if (!work || files.get(owner) === work) forget(from)
}

export function startKeeping(): () => void {
  watchDraftChanges()
  const stopDraft = useDraftStore.subscribe((state, previous) => {
    if (
      state.draft === previous.draft &&
      state.savedDraft === previous.savedDraft &&
      state.savedBoard === previous.savedBoard &&
      state.activeConfiguration === previous.activeConfiguration &&
      state.draftFileName === previous.draftFileName
    ) {
      return
    }
    settle()
  })
  const stopSettings = useTemplateSettingsStore.subscribe((state, previous) => {
    if (state.options !== previous.options || state.savedOptions !== previous.savedOptions) settle()
  })
  const stopSync = useBoardSyncStore.subscribe((state, previous) => {
    if (state.seen !== previous.seen) settle()
  })
  const leave = (): void => {
    surviveOpenings()
    flushKeptDraft()
    keepUnwritten(true)
  }
  window.addEventListener('beforeunload', leave)
  return () => {
    stopDraft()
    stopSettings()
    stopSync()
    window.removeEventListener('beforeunload', leave)
    flushKeptDraft()
  }
}
