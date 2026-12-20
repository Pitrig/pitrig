import { LayoutTemplate, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, PageSection } from '@/app/workspace/PageShell'
import { useEditorPanelStore } from '@/features/configuration/editor/panel-store'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { boardName, displaySize } from '@/features/configuration/board-labels'
import type { DashboardTemplateSummary } from '@shared/templates'
import { CreditLink } from './CreditLink'
import { DashboardThumbnail } from './DashboardThumbnail'
import { DashboardListControls } from './DashboardListControls'
import { effectiveBoard, listedDashboards, splitForBoard } from './dashboard-listing'
import { TemplateCard } from './TemplateCard'
import { OpenTemplateFileButton, ShareTemplateButton } from './TemplateFileButtons'
import { VariantDialog } from './VariantDialog'
import { useDashboardTemplate } from './use-dashboard-template'
import { useInsertScreenStore } from './insert-screen-store'
import { NO_TEMPLATES, useTemplatesStore } from './templates-store'
import { t } from '@shared/ui-text'

export function DashboardSection({
  busy,
  setBusy,
  onNotice,
  onDelete
}: {
  busy: boolean
  setBusy: (busy: boolean) => void
  onNotice: (notice: string) => void
  onDelete: (entry: DashboardTemplateSummary) => void
}): React.JSX.Element {
  const session = useConnectionStore((state) => state.session)
  const draft = useDraftStore((state) => state.draft)
  const offlineBoard = useConnectionStore((state) => state.offlineBoard)
  const hasLocalDraft = useDraftStore((state) => state.hasLocalDraft)
  const templates = useTemplatesStore((state) => state.library ?? NO_TEMPLATES).dashboards
  const sort = useEditorPanelStore((state) => state.templateSort)
  const board = useEditorPanelStore((state) => state.templateBoard)
  const openPicker = useInsertScreenStore((state) => state.openPicker)
  const chooser = useDashboardTemplate(setBusy)
  const [adding, setAdding] = useState<DashboardTemplateSummary>()

  const targetBoard = session?.info.boardId ?? draft?.board ?? offlineBoard
  const { mine, others } = useMemo(
    () =>
      splitForBoard(
        listedDashboards(templates, effectiveBoard(templates, board), sort),
        targetBoard
      ),
    [templates, board, sort, targetBoard]
  )

  const card = (summary: DashboardTemplateSummary): React.JSX.Element => (
    <TemplateCard
      key={summary.id}
      name={summary.name}
      description={summary.description}
      meta={`${t('configs.librarySection.screenCount', { count: summary.screenCount })} · ${t('configs.librarySection.widgetCount', { count: summary.widgetCount })}`}
      preview={<DashboardThumbnail id={summary.id} board={summary.board} />}
      credit={<CreditLink summary={summary} />}
      badges={
        <>
          {summary.origin === 'bundled' ? (
            <Badge
              className="flex-none border-zinc-500/40 bg-zinc-500/15 text-zinc-300"
              variant="outline"
            >
              {t('templates.dashboardSection.starter')}</Badge>
          ) : null}
          <Badge className="flex-none" variant="outline" title={summary.board}>
            {displaySize(summary.board) ?? summary.board}
          </Badge>
        </>
      }
      actions={
        <>
          <Button
            className="h-7 px-2"
            disabled={busy}
            title={t('templates.dashboardSection.replaceEverythingYouHaveOpen')}
            onClick={() => chooser.begin(summary)}
          >
            {t('templates.dashboardSection.use')}</Button>
          <Button
            className="h-7 px-2"
            variant="outline"
            disabled={busy || !hasLocalDraft}
            title={
              hasLocalDraft
                ? t('templates.dashboardSection.addScreensFromThisTemplate')
                : t('templates.dashboardSection.openADashboardFirstThere')
            }
            onClick={() => (summary.variants ? setAdding(summary) : openPicker(summary))}
          >
            <Plus aria-hidden="true" className="mr-1 size-3.5" />
            {t('common.add')}</Button>
          {summary.origin === 'user' ? (
            <div className="grid grid-cols-2 gap-1">
              <ShareTemplateButton
                id={summary.id}
                kind="dashboard"
                name={summary.name}
                disabled={busy}
                onNotice={onNotice}
              />
              <Button
                aria-label={t('configs.librarySection.deleteName', { name: summary.name })}
                className="h-7 px-2 text-red-400 hover:text-red-300"
                variant="outline"
                disabled={busy}
                onClick={() => onDelete(summary)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          ) : null}
        </>
      }
    />
  )

  const list = (entries: readonly DashboardTemplateSummary[]): React.JSX.Element => (
    <ul className="grid gap-2 sm:grid-cols-2">{entries.map(card)}</ul>
  )

  return (
    <PageSection
      title={t('templates.dashboardSection.dashboards')}
      description={
        targetBoard
          ? t('templates.dashboardSection.wholeLayoutsScaledToSize', {
              size: displaySize(targetBoard) ?? targetBoard
            })
          : t('templates.dashboardSection.wholeLayoutsAddTakesScreens')
      }
      actions={
        <>
          <DashboardListControls entries={templates} />
          <OpenTemplateFileButton kind="dashboard" disabled={busy} onNotice={onNotice} />
        </>
      }
    >
      {templates.length === 0 ? (
        <EmptyState
          icon={<LayoutTemplate aria-hidden="true" className="size-6" />}
          title={t('templates.dashboardSection.noDashboards')}
        >
          {t('templates.dashboardSection.emptyBefore')}
          <b>{t('templates.dashboardSection.saveToTemplates')}</b>
          {t('templates.dashboardSection.emptyAfter')}
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {mine.length > 0 && targetBoard ? (
            <h3 className="text-xs font-medium text-foreground">
              {t('start.templates.madeFor', {
                board: boardName(targetBoard),
                size: displaySize(targetBoard) ?? ''
              })}
            </h3>
          ) : null}
          {mine.length > 0 ? list(mine) : null}
          {mine.length > 0 && others.length > 0 ? (
            <h3 className="text-xs font-medium text-muted-foreground">
              {t('start.templates.others')}
            </h3>
          ) : null}
          {others.length > 0 ? list(others) : null}
        </div>
      )}

      {adding ? (
        <VariantDialog
          summary={adding}
          onClose={() => setAdding(undefined)}
          onPick={(variant) => {
            setAdding(undefined)
            openPicker(variant)
          }}
        />
      ) : null}
      {chooser.dialogs}
    </PageSection>
  )
}
