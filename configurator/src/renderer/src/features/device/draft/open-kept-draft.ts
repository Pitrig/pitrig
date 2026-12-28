import { withWidgetIds } from '@shared/configuration-access'
import { migrateConfigurationDocument } from '@shared/configuration-migrate'
import { validateConfigurationDocument } from '@shared/configuration-validate'
import {
  applyBoardTransportDefaults,
  PITRIG_BOARD_IDS,
  type DeviceConfiguration,
  type PitrigBoardId
} from '@shared/device'
import type { DraftOwner, KeptDraft, ReadDraft, UnreadableDraft } from '@shared/draft-keeper'
import { templatePartsOf } from '@shared/template-parts'
import { t } from '@shared/ui-text'
import { useDashboardEditorStore } from '@/features/configuration/editor/store'
import { useTemplateSettingsStore } from '@/features/configuration/editor/template-settings'
import { clearNotice, showNotice } from '@/features/notices/notice-store'
import { useConnectionStore } from '../connection-store'
import { useBoardSyncStore } from '../save/board-sync-store'
import { DRAFT_RESTORED_SOURCE, showNoticeWhileDraftStays } from './draft-replaced'
import { useDraftStore } from './draft-store'

const UNREADABLE_SOURCE = 'draft-unreadable'
const MAXIMUM_TRIES = 2
const SURVIVED_MS = 5000

const openings = new Set<DraftOwner>()

function survived(board: DraftOwner): void {
  if (openings.delete(board)) window.pitrig.draftKeeper.survived(board)
}

function countOpening(board: DraftOwner): void {
  window.pitrig.draftKeeper.opening(board)
  openings.add(board)
  setTimeout(() => survived(board), SURVIVED_MS)
}

export function surviveOpenings(): void {
  for (const board of [...openings]) survived(board)
}

function lastChange(savedAt: string): string {
  const moment = new Date(savedAt)
  const time = moment.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (moment.toDateString() === new Date().toDateString()) {
    return t('draft.restored.today', { time })
  }
  return t('draft.restored.other', { date: moment.toLocaleDateString(), time })
}

export function reportUnreadable(unreadable: UnreadableDraft | undefined): void {
  const text = unreadable?.setAside ? 'draft.unreadable.detail' : 'draft.unreadable.notSetAside'
  showNotice({
    source: UNREADABLE_SOURCE,
    kind: 'error',
    title: t('draft.unreadable.title'),
    ...(unreadable ? { detail: t(text, { path: unreadable.path }) } : {})
  })
}

function boardOf(configuration: unknown): PitrigBoardId | undefined {
  const { board } = configuration as Partial<DeviceConfiguration>
  return PITRIG_BOARD_IDS.find((id) => id === board)
}

function readable(kept: KeptDraft): DeviceConfiguration | undefined {
  try {
    const migrated = migrateConfigurationDocument(kept.configuration)
    const checked = validateConfigurationDocument(migrated, {
      supportedBoards: PITRIG_BOARD_IDS,
      rules: 'stored'
    })
    const configuration = checked.ok ? checked.configuration : (migrated as DeviceConfiguration)
    if (boardOf(configuration) === undefined) return undefined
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
  useBoardSyncStore.setState({ seen: kept.seen })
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

export function modelOfKept({ draft }: ReadDraft): PitrigBoardId | undefined {
  return boardOf(draft.configuration)
}

export function openKeptDraft(board: DraftOwner, { draft, tries }: ReadDraft): boolean {
  countOpening(board)
  const configuration = tries < MAXIMUM_TRIES ? readable(draft) : undefined
  if (configuration) {
    adopt(configuration, draft)
    return true
  }
  void window.pitrig.draftKeeper
    .markUnreadable(board)
    .catch(() => undefined)
    .then(reportUnreadable)
  return false
}
