import { withWidgetIds } from '@shared/configuration-access'
import { migrateConfigurationDocument } from '@shared/configuration-migrate'
import { validateConfigurationDocument } from '@shared/configuration-validate'
import {
  applyBoardTransportDefaults,
  PITRIG_BOARD_IDS,
  type DeviceConfiguration
} from '@shared/device'
import type { KeptDraft, UnreadableDraft } from '@shared/draft-keeper'
import { templatePartsOf } from '@shared/template-parts'
import { t } from '@shared/ui-text'
import { useDashboardEditorStore } from '@/features/configuration/dashboard-editor'
import { useTemplateSettingsStore } from '@/features/configuration/editor/template-settings'
import { clearNotice, showNotice } from '@/features/notices/notice-store'
import { useConnectionStore } from '../connection-store'
import { useDraftStore } from './draft-store'
import { DRAFT_RESTORED_SOURCE, showNoticeWhileDraftStays } from './draft-replaced'

const UNREADABLE_SOURCE = 'draft-unreadable'
const MAXIMUM_TRIES = 2

function lastChange(savedAt: string): string {
  const moment = new Date(savedAt)
  const time = moment.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (moment.toDateString() === new Date().toDateString()) {
    return t('draft.restored.today', { time })
  }
  return t('draft.restored.other', { date: moment.toLocaleDateString(), time })
}

function reportUnreadable(unreadable: UnreadableDraft | undefined): void {
  showNotice({
    source: UNREADABLE_SOURCE,
    kind: 'error',
    title: t('draft.unreadable.title'),
    detail:
      unreadable === undefined || unreadable.setAside
        ? t('draft.unreadable.detail')
        : t('draft.unreadable.notSetAside', { path: unreadable.path })
  })
}

function readable(kept: KeptDraft): DeviceConfiguration | undefined {
  try {
    const migrated = migrateConfigurationDocument(kept.configuration)
    const checked = validateConfigurationDocument(migrated, {
      supportedBoards: PITRIG_BOARD_IDS,
      rules: 'stored'
    })
    const configuration = checked.ok ? checked.configuration : (migrated as DeviceConfiguration)
    if (!PITRIG_BOARD_IDS.includes(configuration.board)) return undefined
    return withWidgetIds(applyBoardTransportDefaults(configuration))
  } catch {
    return undefined
  }
}

function discard(restored: DeviceConfiguration | undefined): void {
  if (useDraftStore.getState().draft !== restored) return
  useDraftStore.getState().discardDraft(useConnectionStore.getState().session)
  useDashboardEditorStore.getState().resetEditorState()
  clearNotice(DRAFT_RESTORED_SOURCE)
}

function adopt(configuration: DeviceConfiguration, kept: KeptDraft): void {
  useDraftStore.getState().replaceLocalDraft(configuration, kept.fileName, { unsaved: true })
  useDashboardEditorStore.getState().resetEditorState()
  useTemplateSettingsStore.getState().load(templatePartsOf(kept.settings), { unsaved: true })
  const restored = useDraftStore.getState().draft
  showNoticeWhileDraftStays(
    {
      source: DRAFT_RESTORED_SOURCE,
      kind: 'info',
      title: t('draft.restored.title'),
      detail: lastChange(kept.savedAt),
      actions: [{ label: t('draft.restored.discard'), run: () => discard(restored) }]
    },
    restored
  )
}

export async function restoreKeptDraft(): Promise<boolean> {
  const { draftKeeper } = window.pitrig
  const kept = await draftKeeper.read().catch(() => undefined)
  if (!kept || kept.kind === 'none') return false
  const configuration =
    kept.kind === 'draft' && kept.tries < MAXIMUM_TRIES ? readable(kept.draft) : undefined
  if (kept.kind === 'draft' && configuration) {
    adopt(configuration, kept.draft)
    return true
  }
  const unreadable =
    kept.kind === 'draft' ? await draftKeeper.markUnreadable().catch(() => undefined) : kept
  reportUnreadable(unreadable)
  return false
}
