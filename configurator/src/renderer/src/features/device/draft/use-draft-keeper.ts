import { useEffect } from 'react'

import type { DeviceConfiguration } from '@shared/device'
import type { TemplateOption } from '@shared/template-parts'
import { t } from '@shared/ui-text'
import {
  settingsForSave,
  useTemplateSettingsStore
} from '@/features/configuration/editor/template-settings'
import { dashboardForSave } from '@/features/configuration/editor/template-settings-focus'
import { clearNotice, showNotice } from '@/features/notices/notice-store'
import { useDeviceStore } from '../device-store'
import { watchDraftChanges } from './draft-replaced'
import { restoreKeptDraft } from './restore-kept-draft'
import { hasUnsavedWork } from './unsaved-work'

const KEEP_DELAY_MS = 1000
const SURVIVED_MS = 5000
const FAILED_SOURCE = 'draft-keep-failed'

interface Work {
  configuration: DeviceConfiguration
  fileName?: string
  options: TemplateOption[]
}

let inFile: Work | undefined
let fileMayExist = false
let timer: ReturnType<typeof setTimeout> | undefined
let restoring: Promise<void> | undefined

function currentWork(): Work | undefined {
  const configuration = dashboardForSave()
  if (!configuration) return undefined
  const { options } = useTemplateSettingsStore.getState()
  return { configuration, fileName: useDeviceStore.getState().draftFileName, options }
}

function workToKeep(): Work | undefined {
  const work = hasUnsavedWork() ? currentWork() : undefined
  const kept =
    work?.configuration === inFile?.configuration &&
    work?.fileName === inFile?.fileName &&
    work?.options === inFile?.options
  return kept ? undefined : work
}

function reportKept(kept: boolean): void {
  if (kept) {
    clearNotice(FAILED_SOURCE)
    return
  }
  inFile = undefined
  showNotice({
    source: FAILED_SOURCE,
    kind: 'error',
    title: t('draft.keepFailed.title'),
    detail: t('draft.keepFailed.detail')
  })
}

function stopTimer(): boolean {
  const pending = timer !== undefined
  clearTimeout(timer)
  timer = undefined
  return pending
}

function keep(work: Work, now: boolean): void {
  inFile = work
  fileMayExist = true
  const { configuration, fileName } = work
  const request = { configuration, fileName, settings: settingsForSave() }
  if (now) reportKept(window.pitrig.draftKeeper.keepNow(request))
  else window.pitrig.draftKeeper.keep(request).then(reportKept, () => reportKept(false))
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
  if (hasUnsavedWork()) {
    keepSoon()
    return
  }
  stopTimer()
  if (!fileMayExist) return
  inFile = undefined
  fileMayExist = false
  void window.pitrig.draftKeeper.clear().catch(() => undefined)
}

export function flushKeptDraft(): void {
  const work = stopTimer() ? workToKeep() : undefined
  if (work) keep(work, true)
}

function startKeeping(): () => void {
  const stopStore = useDeviceStore.subscribe((state, previous) => {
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
  const { survived } = window.pitrig.draftKeeper
  const survivedTimer = setTimeout(survived, SURVIVED_MS)
  const leave = (): void => {
    survived()
    flushKeptDraft()
  }
  window.addEventListener('beforeunload', leave)
  settle()
  return () => {
    stopStore()
    stopSettings()
    clearTimeout(survivedTimer)
    window.removeEventListener('beforeunload', leave)
    flushKeptDraft()
  }
}

async function restore(): Promise<void> {
  if (!(await restoreKeptDraft().catch(() => false))) return
  fileMayExist = true
  inFile = currentWork()
}

export function useDraftKeeper(): void {
  useEffect(() => {
    watchDraftChanges()
    let stopped = false
    let stop = (): void => undefined
    restoring ??= restore()
    void restoring.then(() => {
      if (!stopped) stop = startKeeping()
    })
    return () => {
      stopped = true
      stop()
    }
  }, [])
}
