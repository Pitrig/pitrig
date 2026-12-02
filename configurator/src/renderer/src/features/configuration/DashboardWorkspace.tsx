import { Image, LayoutTemplate, PenTool, Type } from 'lucide-react'

import { SubTabs, type SubTab } from '@/app/workspace/SubTabs'
import { useWorkspaceStore, type DashboardView } from '@/app/workspace/workspace-store'
import { CanvasView } from '@/features/configuration/CanvasView'
import { DashboardActions } from '@/features/configuration/DashboardActions'
import { useEditorShortcuts } from '@/features/configuration/editor/use-editor-shortcuts'
import { FontsPage } from '@/features/font-library/FontsPage'
import { ImagesPage } from '@/features/image-assets/ImagesPage'
import { InsertScreenDialog } from '@/features/templates/InsertScreenDialog'
import { OpenReportNotice } from '@/features/dashboard-files/OpenReportNotice'
import { TemplatesPage } from '@/features/templates/TemplatesPage'
import { t } from '@shared/ui-text'

const VIEWS: ReadonlyArray<SubTab<DashboardView>> = [
  { id: 'canvas', label: t('dashboard.dashboardWorkspace.canvas'), icon: PenTool },
  { id: 'templates', label: t('dashboard.dashboardWorkspace.templates'), icon: LayoutTemplate },
  { id: 'fonts', label: t('fonts.fontsPage.fonts'), icon: Type },
  { id: 'images', label: t('images.imagesPage.images'), icon: Image }
]

export function DashboardWorkspace(): React.JSX.Element {
  const view = useWorkspaceStore((state) => state.dashboardView)
  const setView = useWorkspaceStore((state) => state.setDashboardView)

  useEditorShortcuts(view === 'canvas')

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <SubTabs
        label={t('dashboard.dashboardWorkspace.dashboardPages')}
        tabs={VIEWS}
        value={view}
        onChange={setView}
        actions={
          <DashboardActions canvas={view === 'canvas'} />
        }
      />
      <OpenReportNotice />
      {view === 'canvas' ? (
        <CanvasView />
      ) : view === 'templates' ? (
        <TemplatesPage />
      ) : view === 'fonts' ? (
        <FontsPage />
      ) : (
        <ImagesPage />
      )}
      <InsertScreenDialog />
    </div>
  )
}
