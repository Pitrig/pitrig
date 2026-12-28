import { create } from 'zustand'

import { isUnresolvedFonts, lostAssetsText, type SaveProgress } from '@shared/save-to-board'
import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { writeEventLog } from '@/lib/event-log'
import { showNotice, clearNotice } from '@/features/notices/notice-store'
import { operationErrorMessage } from '../bridge-errors'
import { useConnectionStore } from '../connection-store'
import { useDraftStore } from '../draft/draft-store'
import { formatConfiguration } from '../draft/draft-text'
import { saveErrorText } from './save-error-text'
import { t } from '@shared/ui-text'

interface SaveToBoardStore {
  running: boolean
  progress?: SaveProgress
  unresolvedFonts?: string[]
  firmwareBehind?: string
  failed: boolean
  outdatedByReturn: boolean
  savedAt?: number
  dismissUnresolvedFonts: () => void
  dismissFirmwareBehind: () => void
}

export const useSaveToBoardStore = create<SaveToBoardStore>((set) => ({
  running: false,
  failed: false,
  outdatedByReturn: false,
  dismissUnresolvedFonts: () => set({ unresolvedFonts: undefined }),
  dismissFirmwareBehind: () => set({ firmwareBehind: undefined })
}))

const SOURCE = 'save'
const SAVED_LABEL_MS = 4000
const NOTHING_SAVED = {
  failed: false,
  outdatedByReturn: false,
  savedAt: undefined,
  unresolvedFonts: undefined,
  firmwareBehind: undefined
}

export function forgetSaveOutcome(): void {
  if (useSaveToBoardStore.getState().running) return
  useSaveToBoardStore.setState(NOTHING_SAVED)
  clearNotice(SOURCE)
}

useConnectionStore.subscribe((state, previous) => {
  const returned = state.status === 'connected' && previous.status !== 'connected'
  if (returned && useSaveToBoardStore.getState().outdatedByReturn) forgetSaveOutcome()
})

function cancelUploads(): void {
  void window.pitrig.cancelFontUpload()
  void window.pitrig.cancelImageUpload()
}

function showProgress(progress?: SaveProgress): void {
  if (!progress) {
    showNotice({ source: SOURCE, kind: 'progress', title: t('notices.save.starting') })
    return
  }
  const percent =
    progress.total > 0 ? Math.min(100, Math.round((progress.completed / progress.total) * 100)) : undefined
  const stage = t(`save.stage.${progress.stage}`)
  showNotice({
    source: SOURCE,
    kind: 'progress',
    title: percent === undefined ? stage : t('notices.save.stagePercent', { stage, percent }),
    detail: progress.message,
    ...(percent === undefined ? {} : { percent }),
    ...(progress.stage === 'uploading'
      ? { actions: [{ label: t('common.cancel'), run: cancelUploads }] }
      : {})
  })
}

function sentences(...parts: (string | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

function showCancelled(lost?: string): void {
  showNotice({
    source: SOURCE,
    kind: 'info',
    title: t('notices.save.cancelled'),
    detail: sentences(lost, t('notices.save.workIsHere'))
  })
}

function showFailure(
  message: string,
  documents?: ConfigurationDocumentId[],
  lost?: string
): void {
  useSaveToBoardStore.setState({ failed: true, outdatedByReturn: lost === undefined })
  showNotice({
    source: SOURCE,
    kind: 'error',
    title: t('notices.save.notSaved'),
    detail: sentences(lost, saveErrorText(message), t('notices.save.workIsHere')),
    actions: [
      { label: t('notices.tryAgain'), run: () => void saveDraftToBoard(documents), primary: true }
    ]
  })
}

function showSaveFailure(
  message: string,
  documents?: ConfigurationDocumentId[],
  lost?: string
): void {
  if (useConnectionStore.getState().status === 'connected') {
    showFailure(message, documents, lost)
    return
  }
  useSaveToBoardStore.setState({ failed: true, outdatedByReturn: lost === undefined })
  showNotice({
    source: SOURCE,
    kind: 'error',
    title: t('notices.save.notSaved'),
    detail: sentences(t('notices.save.boardDisconnected'), lost)
  })
}

export async function saveDraftToBoard(
  documents?: ConfigurationDocumentId[]
): Promise<void> {
  if (useSaveToBoardStore.getState().running) return
  const draft = useDraftStore.getState().draft
  if (!draft) {
    showFailure(t('dashboard.configurationActions.thereIsNoConfigurationTo'), documents)
    return
  }
  const json = formatConfiguration(draft)

  useSaveToBoardStore.setState({ ...NOTHING_SAVED, running: true, progress: undefined })
  showProgress()
  const stopProgress = window.pitrig.onSaveProgress((progress) => {
    useSaveToBoardStore.setState({ progress })
    showProgress(progress)
  })
  try {
    const result = await window.pitrig.saveToBoard({
      json,
      ...(documents ? { documents } : {})
    })
    writeEventLog('Save to board completed', result)
    if (!result.ok) {
      if (isUnresolvedFonts(result.error)) {
        useSaveToBoardStore.setState({ unresolvedFonts: result.error.families })
        clearNotice(SOURCE)
      } else if (result.error.code === 'firmware_behind') {
        useSaveToBoardStore.setState({ firmwareBehind: result.error.message })
        clearNotice(SOURCE)
      } else {
        const { code, message } = result.error
        const missing = lostAssetsText(result.error)
        const lost = missing && sentences(missing, t('save.lostAssets.remedy'))
        if (code === 'cancelled') showCancelled(lost)
        else showSaveFailure(message, documents, lost)
      }
      return
    }
    useDraftStore
      .getState()
      .markConfigurationSaved(
        result.value.configuration as DeviceConfiguration,
        result.value.applyFailed === undefined,
        result.value.documents
      )
    if (result.value.reconnectFailed) {
      showNotice({
        source: SOURCE,
        kind: 'error',
        title: t('notices.save.savedBoardMissing'),
        detail: describeSave(result.value)
      })
      useSaveToBoardStore.setState({ outdatedByReturn: true })
      return
    }
    const savedAt = Date.now()
    useSaveToBoardStore.setState({ savedAt })
    window.setTimeout(() => {
      if (useSaveToBoardStore.getState().savedAt === savedAt) {
        useSaveToBoardStore.setState({ savedAt: undefined })
      }
    }, SAVED_LABEL_MS)
    showNotice({
      source: SOURCE,
      kind: 'success',
      title: t('notices.save.saved'),
      detail: describeSave(result.value)
    })
  } catch (error) {
    showSaveFailure(operationErrorMessage(error), documents)
  } finally {
    stopProgress()
    useSaveToBoardStore.setState({ running: false, progress: undefined })
  }
}

function describeSave(value: {
  fontsUploaded: boolean
  imagesUploaded: boolean
  imagesKept?: string[]
  restarted: boolean
  reconnectFailed?: boolean
  applyFailed?: string
}): string {
  if (value.reconnectFailed) {
    return t('device.saveToBoardStore.savedButTheBoardDid')
  }
  if (value.applyFailed) {
    return t('device.saveToBoardStore.savedTheBoardKeepsShowing', { applyFailed: value.applyFailed })
  }
  const kept = value.imagesKept?.length
    ? ` ${t('device.saveToBoardStore.keptBoardImages', { images: value.imagesKept.join(', ') })}`
    : ''
  if (value.fontsUploaded && value.imagesUploaded) {
    return `${t('device.saveToBoardStore.fontsAndImagesInstalled')}${kept}`
  }
  if (value.imagesUploaded) {
    return `${t('device.saveToBoardStore.imagesInstalled')}${kept}`
  }
  if (value.fontsUploaded) {
    return `${t('device.saveToBoardStore.fontsInstalledAndConfigurationSaved')}${kept}`
  }
  if (value.restarted) {
    return `${t('save.saveToBoardService.savedTheBoardIsRestarting')}${kept}`
  }
  return `${t('device.saveToBoardStore.savedTheBoardIsRunning')}${kept}`
}
