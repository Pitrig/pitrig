import { useDashboardEditorStore } from '@/features/configuration/editor/store'
import { useTemplateSettingsStore } from '@/features/configuration/editor/template-settings'
import { recordNow } from '@/features/configuration/editor/template-settings-focus'
import { useStartStore } from '@/features/configuration/preview/start-store'
import { useOpenReportStore } from '@/features/dashboard-files/open-report-store'
import { newModulesOrigin } from '@/features/device/draft/draft-history'
import { clearDraftNotices } from '@/features/device/draft/draft-replaced'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useBoardSyncStore } from '@/features/device/save/board-sync-store'
import { forgetSaveOutcome } from '@/features/device/save/save-to-board-store'
import { useBoardUpdateStore } from '@/features/firmware-update/board-update-store'
import { useFirmwareUpdateStore } from '@/features/firmware-update/firmware-update-store'
import { useModulesStore } from '@/features/modules/modules-store'
import { LAMP_NOTICE } from '@/features/modules/preview/lamp-notice'
import { clearNotice } from '@/features/notices/notice-store'

export interface Bench {
  draft: ReturnType<typeof useDraftStore.getState>
  settings: ReturnType<typeof useTemplateSettingsStore.getState>
  editor: ReturnType<typeof useDashboardEditorStore.getState>
  seen?: string
}

function emptyBench(): Bench {
  return {
    draft: { ...useDraftStore.getInitialState(), modulesOrigin: newModulesOrigin() },
    settings: useTemplateSettingsStore.getInitialState(),
    editor: useDashboardEditorStore.getInitialState()
  }
}

export function takeBench(): Bench {
  recordNow()
  return {
    draft: useDraftStore.getState(),
    settings: useTemplateSettingsStore.getState(),
    editor: useDashboardEditorStore.getState(),
    seen: useBoardSyncStore.getState().seen
  }
}

export function putBench({ draft, settings, editor, seen }: Bench = emptyBench()): void {
  forgetTheOtherBoard()
  useTemplateSettingsStore.getState().reset()
  useDraftStore.setState(
    {
      ...draft,
      activeConfiguration: undefined,
      lastActiveConfiguration: draft.activeConfiguration ?? draft.lastActiveConfiguration,
      runningConfiguration: undefined,
      replacement: undefined,
      rebootRequired: false,
      editDepth: 0,
      editRecorded: false
    },
    true
  )
  useTemplateSettingsStore.setState(settings, true)
  useDashboardEditorStore.setState(
    { ...editor, activeTool: 'select', toolSticky: false, pendingInsert: undefined },
    true
  )
  useBoardSyncStore.setState({ question: undefined, resolvedKey: undefined, seen })
}

function forgetTheOtherBoard(): void {
  clearDraftNotices()
  clearNotice(LAMP_NOTICE)
  useModulesStore.getState().select(0)
  useFirmwareUpdateStore.getState().setSource(undefined)
  useOpenReportStore.getState().dismiss()
  useStartStore.getState().reset()
  if (!useBoardUpdateStore.getState().running) useBoardUpdateStore.getState().dismiss()
  forgetSaveOutcome()
}
