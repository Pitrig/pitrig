import { useEditorPanelStore } from '@/features/configuration/editor/panel-store'
import { useDashboardEditorStore } from '@/features/configuration/dashboard-editor'
import { transferReportLines } from '@/features/configuration/transfer-report'
import { describeAssets } from '@/features/dashboard-files/open-dashboard'
import { useOpenReportStore } from '@/features/dashboard-files/open-report-store'
import { hasUnsavedWork } from '@/features/device/draft/unsaved-work'
import {
  collectFontRequirements,
  missingFontFamilies
} from '@/features/font-library/font-requirements'
import { showNotice, clearNotice } from '@/features/notices/notice-store'
import { useWorkspaceStore } from '@/app/workspace/workspace-store'
import { confirmAction } from '@/components/ui/confirm-store'
import type { DeviceConfiguration } from '@shared/device'
import { assembleParts, type PartChoice } from '@shared/template-parts'
import type { DashboardTemplateSummary } from '@shared/templates'
import { t } from '@shared/ui-text'
import { adoptDashboard } from './adopt-dashboard'
import { isEmptyDashboard } from './empty-dashboard'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'

const SOURCE = 'templates.use'
const FONTS = `${SOURCE}.fonts`

function fail(detail?: string): void {
  const title = t('templates.dashboardSection.failedToApplyTheTemplate')
  showNotice({ source: SOURCE, kind: 'error', title, detail })
}

export async function applyDashboardTemplate(
  summary: DashboardTemplateSummary,
  choice?: PartChoice
): Promise<boolean> {
  const { draft, replaceLocalDraft } = useDraftStore.getState()
  const { session, offlineBoard, board } = useConnectionStore.getState()
  if (
    hasUnsavedWork() &&
    !isEmptyDashboard(draft) &&
    !(await confirmAction(
      t('templates.dashboardSection.replaceEverythingYouHaveOpen2', { name: summary.name })
    ))
  ) {
    return false
  }
  clearNotice(SOURCE)
  clearNotice(FONTS)
  try {
    const result = await window.pitrig.adoptTemplate({ id: summary.id, kind: 'dashboard' })
    if (!result.ok) {
      fail(result.error.message)
      return false
    }
    if (useConnectionStore.getState().board !== board) return false
    const parts = result.value.parts ?? summary.parts
    const source =
      choice && parts
        ? assembleParts(result.value.configuration, parts, choice)
        : result.value.configuration
    const adopted = adoptDashboard(source, {
      draft,
      board: session?.info.boardId ?? draft?.board ?? offlineBoard,
      display: session?.info.display,
      fit: useEditorPanelStore.getState().transferFit
    })
    if (!adopted.ok) {
      fail(t('templates.dashboardSection.nameWouldNotBeAccepted', { name: summary.name, error: adopted.error }))
      return false
    }
    replaceLocalDraft(adopted.configuration, undefined, { unsaved: true })
    useDashboardEditorStore.getState().resetEditorState()
    useOpenReportStore.getState().dismiss()
    announce(summary, source.board, adopted, describeAssets(result.value.report))
    void announceMissingFonts(adopted.configuration)
    useWorkspaceStore.getState().setDashboardView('canvas')
    return true
  } catch (error) {
    fail(error instanceof Error ? error.message : undefined)
    return false
  }
}

function announce(
  summary: DashboardTemplateSummary,
  from: string,
  adopted: Extract<ReturnType<typeof adoptDashboard>, { ok: true }>,
  assets: string[]
): void {
  const { report } = adopted
  const changed =
    from !== adopted.configuration.board ||
    report.from.width !== report.to.width ||
    report.from.height !== report.to.height
  const lines = [...assets, ...(changed ? transferReportLines(report) : [])]
  if (lines.length > 0) {
    showNotice({
      source: SOURCE,
      kind: 'info',
      title: t('templates.dashboardSection.nameIsNowTheLocal', { name: summary.name }),
      detail: lines.join(' ')
    })
  }
}

async function announceMissingFonts(configuration: DeviceConfiguration): Promise<void> {
  const library = await window.pitrig.listFontLibrary().catch(() => undefined)
  if (!library) return
  const missing = missingFontFamilies(
    collectFontRequirements(configuration),
    library.entries.map((entry) => entry.id)
  )
  if (missing.length > 0) {
    showNotice({
      source: FONTS,
      kind: 'info',
      title: t('fonts.fontsPage.unresolvedFamilies', { count: missing.length })
    })
  }
}
