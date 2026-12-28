import { writeEventLog } from '@/lib/event-log'
import { t } from '@shared/ui-text'
import { confirmAction } from '@/components/ui/confirm-store'
import { bridgeErrorMessage, operationErrorMessage } from '@/features/device/bridge-errors'
import { useDashboardEditorStore } from '@/features/configuration/dashboard-editor'
import { dashboardForSave } from '@/features/configuration/editor/template-settings-focus'
import { reloadDraftFromBoard } from '@/features/device/apply-device-state'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { formatConfiguration } from '@/features/device/draft/draft-text'
import { hasUnsavedWork } from '@/features/device/draft/unsaved-work'
import { validateConfigurationDocument } from '@shared/configuration-validate'
import { newerDocumentsReason } from '@shared/newer-documents'
import {
  applyBoardTransportDefaults,
  BOARD_PROFILES,
  PITRIG_BOARD_IDS,
  type DeviceConfiguration,
  type DeviceResult,
  type PitrigBoardId
} from '@shared/device'
import type { DeviceDisplayPanel } from '@shared/display-panel'
import type { DisplayRotation } from '@shared/display-rotation'
import {
  transferConfiguration,
  type LayoutFit,
  type LayoutTransferResult
} from '@shared/layout-transfer'
import { adoptOpenedDashboard } from '@/features/dashboard-files/open-dashboard'
import { useOpenReportStore } from '@/features/dashboard-files/open-report-store'
import { boardLabel, fitOutcome } from './board-labels'
import { useStartStore } from './preview/start-store'

export type ActionFeedback = { kind: 'success' | 'error'; message: string }

function adoptNewDocument(configuration: DeviceConfiguration, fileName?: string): void {
  useDraftStore.getState().replaceLocalDraft(applyBoardTransportDefaults(configuration), fileName)
  useDashboardEditorStore.getState().resetEditorState()
  useOpenReportStore.getState().dismiss()
  useStartStore.getState().reset()
}

export async function createConfiguration(board: PitrigBoardId): Promise<ActionFeedback> {
  if (
    hasUnsavedWork() &&
    !(await confirmAction(t('dashboard.configurationActions.discardTheCurrentLocalDraft')))
  ) {
    return { kind: 'error', message: t('dashboard.configurationActions.keptTheCurrentDraft') }
  }
  adoptNewDocument({ board })
  return { kind: 'success', message: t('dashboard.configurationActions.newBoardConfigurationCreatedLocally', { board: board }) }
}

export async function openConfigurationFile(): Promise<ActionFeedback | undefined> {
  if (hasUnsavedWork() && !(await confirmAction(t('dashboard.configurationActions.discardTheCurrentLocalDraft2')))) {
    return undefined
  }
  try {
    const result = await window.pitrig.loadConfigurationFile()
    writeEventLog('Configuration file load completed', result)
    if (!result.ok) return { kind: 'error', message: result.error.message }
    if (!result.value) return undefined
    if (result.value.kind === 'dashboard') {
      return adoptOpenedDashboard(result.value.dashboard, result.value.fileName)
    }
    adoptNewDocument(result.value.configuration, result.value.fileName)
    return { kind: 'success', message: t('dashboard.configurationActions.fileNameLoaded', { fileName: result.value.fileName }) }
  } catch (error) {
    return { kind: 'error', message: bridgeErrorMessage(error) }
  }
}

export async function saveConfigurationFile(): Promise<ActionFeedback | undefined> {
  const draft = dashboardForSave()
  if (!draft) return { kind: 'error', message: t('dashboard.configurationActions.thereIsNoConfigurationTo') }
  try {
    const result = await window.pitrig.saveConfigurationFile({
      json: formatConfiguration(draft)
    })
    writeEventLog('Configuration file save completed', result)
    if (!result.ok) return { kind: 'error', message: result.error.message }
    if (!result.value.saved) return undefined
    useDraftStore.getState().markDraftWritten(draft, result.value.fileName)
    return { kind: 'success', message: result.value.fileName ? t('dashboard.configurationActions.fileNameSaved', { fileName: result.value.fileName }) : t('dashboard.configurationActions.configurationSaved') }
  } catch (error) {
    return { kind: 'error', message: bridgeErrorMessage(error) }
  }
}

export async function openSavedConfiguration(id: string): Promise<ActionFeedback> {
  if (hasUnsavedWork() && !(await confirmAction(t('dashboard.configurationActions.discardTheCurrentLocalDraft3', { id: id })))) {
    return { kind: 'error', message: t('dashboard.configurationActions.keptTheCurrentDraft') }
  }
  const result = await window.pitrig.readSavedConfiguration({ id })
  if (!result.ok) return { kind: 'error', message: result.error.message }
  adoptNewDocument(result.value.configuration, `${result.value.name}.json`)
  return { kind: 'success', message: t('dashboard.configurationActions.nameOpened', { name: result.value.name }) }
}

export async function openRecentConfiguration(path: string): Promise<ActionFeedback> {
  if (hasUnsavedWork() && !(await confirmAction(t('dashboard.configurationActions.discardTheCurrentLocalDraft4')))) {
    return { kind: 'error', message: t('dashboard.configurationActions.keptTheCurrentDraft') }
  }
  const result = await window.pitrig.readRecentConfiguration({ path })
  if (!result.ok) return { kind: 'error', message: result.error.message }
  adoptNewDocument(result.value.configuration, result.value.fileName)
  return { kind: 'success', message: t('dashboard.configurationActions.fileNameOpened', { fileName: result.value.fileName }) }
}

export async function convertDraftToBoard(
  target: PitrigBoardId,
  fit: LayoutFit,
  display?: { width: number; height: number }
): Promise<{ feedback?: ActionFeedback; report?: LayoutTransferResult }> {
  const { draft, setDraft } = useDraftStore.getState()
  if (!draft) return { feedback: { kind: 'error', message: t('dashboard.configurationActions.thereIsNoDraftTo') } }
  const profile = BOARD_PROFILES[draft.board]
  if (!profile) {
    return { feedback: { kind: 'error', message: t('dashboard.configurationActions.theDraftNamesAnUnknown') } }
  }
  const from = profile.display ?? NO_DISPLAY
  const to = display ?? BOARD_PROFILES[target].display ?? NO_DISPLAY
  if (
    !(await confirmAction(
      t('dashboard.configurationActions.convertTheDraftFromFrom', {
        from: sizeLabel(from),
        to: sizeLabel(to),
        outcome: fitOutcome(from, to, fit)
      })
    ))
  ) {
    return {}
  }

  const transferred = transferConfiguration(draft, { board: target, display, fit })
  const converted = applyBoardTransportDefaults(transferred.configuration)
  const validated = validateConfigurationDocument(converted, { supportedBoards: PITRIG_BOARD_IDS, rules: 'stored' })
  if (!validated.ok && !transferred.blocking) {
    return {
      report: transferred,
      feedback: {
        kind: 'error',
        message: t('dashboard.configurationActions.theConvertedLayoutWouldNot', { error: validated.error })
      }
    }
  }
  setDraft(validated.ok ? validated.configuration : converted)
  return {
    report: transferred,
    feedback: { kind: 'success', message: t('dashboard.configurationActions.convertedToTarget', { target: boardLabel(target) }) }
  }
}

const NO_DISPLAY = { width: 0, height: 0 }

function sizeLabel(size: { width: number; height: number }): string {
  return size.width === 0 || size.height === 0
    ? t('dashboard.configurationActions.aBoardWithNoDisplay')
    : `${size.width} × ${size.height}`
}

export async function readConfigurationFromBoard(): Promise<ActionFeedback> {
  const newer = newerDocumentsReason(useConnectionStore.getState().session)
  if (newer) return { kind: 'error', message: newer }
  return run('read', () => window.pitrig.readDeviceConfiguration(), (state) => {
    if (state.session && state.board === useConnectionStore.getState().board) {
      reloadDraftFromBoard(state.session)
      useDashboardEditorStore.getState().resetEditorState()
    }
    return t('dashboard.configurationActions.activeConfigurationReadFromThe')
  })
}

export async function resetBoardConfiguration(): Promise<ActionFeedback | undefined> {
  if (!(await confirmAction(t('dashboard.configurationActions.resetTheSavedConfigurationTo'), { danger: true }))) {
    return undefined
  }
  const { board } = useConnectionStore.getState()
  return run('reset', () => window.pitrig.resetDeviceConfiguration(), (result) => {
    if (useConnectionStore.getState().board === board) {
      useDraftStore.getState().markConfigurationReset(result.configuration)
    }
    return t('dashboard.configurationActions.factoryConfigurationSavedRestartThe')
  })
}

export async function setDisplayPanel(panel: DeviceDisplayPanel): Promise<ActionFeedback | undefined> {
  if (!(await confirmAction(t('firmware.displayPanel.confirm')))) return undefined
  return run('display panel', () => window.pitrig.setDisplayPanel({ panel }), () =>
    t('firmware.displayPanel.switched')
  )
}

export async function setDisplayRotation(rotation: DisplayRotation): Promise<ActionFeedback | undefined> {
  if (!(await confirmAction(t('firmware.displayRotation.confirm')))) return undefined
  return run('display rotation', () => window.pitrig.setDisplayRotation({ rotation }), () =>
    t('firmware.displayRotation.switched')
  )
}

export async function restartBoard(): Promise<ActionFeedback | undefined> {
  if (!(await confirmAction(t('dashboard.configurationActions.restartTheConnectedPitrigBoard')))) return undefined
  return run('reboot', () => window.pitrig.rebootDevice(), () => t('dashboard.configurationActions.boardIsRestarting'))
}

async function run<T>(
  operation: string,
  action: () => Promise<DeviceResult<T>>,
  onSuccess: (value: T) => string
): Promise<ActionFeedback> {
  try {
    const result = await action()
    writeEventLog(`Configuration ${operation} completed`, result)
    if (!result.ok) return { kind: 'error', message: result.error.message }
    return { kind: 'success', message: onSuccess(result.value) }
  } catch (error) {
    const message = operationErrorMessage(error)
    writeEventLog(`Configuration ${operation} failed`, { message })
    return { kind: 'error', message }
  }
}
