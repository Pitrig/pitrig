import { useEffect, useMemo } from 'react'

import { useWorkspaceStore } from '@/app/workspace/workspace-store'
import { Button } from '@/components/ui/button'
import { DashboardThumbnail } from '@/features/templates/DashboardThumbnail'
import { bestStarters } from '@/features/templates/dashboard-listing'
import { NO_TEMPLATES, useTemplatesStore } from '@/features/templates/templates-store'
import { useDashboardTemplate } from '@/features/templates/use-dashboard-template'
import type { PitrigBoardId } from '@shared/device'
import { boardName } from '@shared/board-names'
import { t } from '@shared/ui-text'
import { useStartStore } from './start-store'

const STARTERS = 3

export function StarterOverlay({
  board,
  display
}: {
  board: PitrigBoardId
  display: { width: number; height: number }
}): React.JSX.Element {
  const library = useTemplatesStore((state) => state.library)
  const refresh = useTemplatesStore((state) => state.refresh)
  const dismiss = useStartStore((state) => state.dismiss)
  const setDashboardView = useWorkspaceStore((state) => state.setDashboardView)
  const chooser = useDashboardTemplate()
  useEffect(() => {
    if (!library) void refresh()
  }, [library, refresh])
  const starters = useMemo(
    () => bestStarters((library ?? NO_TEMPLATES).dashboards, board, STARTERS),
    [library, board]
  )
  const title = t('start.overlay.title', {
    board: boardName(board),
    width: display.width,
    height: display.height
  })

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-3">
      <section
        aria-label={title}
        className="pointer-events-auto flex max-h-full w-full max-w-3xl flex-col gap-2 overflow-auto rounded-md border bg-background/95 p-3 text-xs shadow-xl"
        onKeyDown={(event) => {
          if (event.key === 'Escape') dismiss()
        }}
      >
        <h2 className="text-sm font-semibold text-foreground">
          {title}
        </h2>
        <ul className="grid grid-cols-3 gap-2">
          {library
            ? starters.map((summary) => (
                <li key={summary.id} className="flex min-w-0 flex-col gap-1">
                  <div className="aspect-3/2 overflow-hidden rounded border bg-black/40 p-1">
                    <DashboardThumbnail id={summary.id} board={summary.board} />
                  </div>
                  <span className="truncate font-medium" title={summary.name}>
                    {summary.name}
                  </span>
                  <Button
                    className="h-7 px-2"
                    disabled={chooser.busy}
                    onClick={() => chooser.begin(summary)}
                  >
                    {t('templates.dashboardSection.use')}
                  </Button>
                </li>
              ))
            : Array.from({ length: STARTERS }, (_, index) => (
                <li key={index} className="aspect-3/2 rounded border bg-black/20" />
              ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button className="h-7 px-2" variant="outline" onClick={() => setDashboardView('templates')}>
            {t('start.overlay.all')}
          </Button>
          <Button className="h-7 px-2" variant="outline" onClick={dismiss}>
            {t('start.overlay.startEmpty')}
          </Button>
        </div>
      </section>
      {chooser.dialogs}
    </div>
  )
}
