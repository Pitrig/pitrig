import { useEffect } from 'react'
import { Copy, Redo2, Trash2, Undo2 } from 'lucide-react'
import { BOARD_PROFILES } from '@shared/device'
import { EmptyCanvas } from './EmptyCanvas'
import { StarterOverlay } from './StarterOverlay'
import { useStartStore } from './start-store'
import { isEmptyDashboard } from '@/features/templates/empty-dashboard'
import { duplicateWidget, findWidget, useDashboardEditorStore } from '../dashboard-editor'
import { documentFonts } from '@shared/document-fonts'
import { useFontFaceStore } from '@/features/font-library/font-face-store'
import { deleteSelection } from './menu-entries'
import { usePreviewAssetStore } from './preview-assets'
import { Widgets } from './PreviewCanvas'
import { ArrangeToolbar, ToolbarTabs } from './toolbar/PreviewChrome'
import { CanvasStatusBar } from './CanvasStatusBar'
import { ToolPalette } from './ToolPalette'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { withEditGroup } from '@/features/device/edit-group'
import { t } from '@shared/ui-text'

export function DisplayPreview(): React.JSX.Element {
  const session = useConnectionStore((state) => state.session)
  const draft = useDraftStore((state) => state.draft)
  const activeConfiguration = useDraftStore((state) => state.activeConfiguration)
  const offlineBoard = useConnectionStore((state) => state.offlineBoard)
  const configuration = draft ?? activeConfiguration ?? session?.configuration
  const display = configuration
    ? BOARD_PROFILES[configuration.board]?.display
    : (session?.info.display ??
      (offlineBoard ? BOARD_PROFILES[offlineBoard]?.display : undefined))
  const selection = useDashboardEditorStore((state) => state.selection)
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const select = useDashboardEditorStore((state) => state.select)
  const selectMany = useDashboardEditorStore((state) => state.selectMany)
  const refreshPreviewAssets = usePreviewAssetStore((state) => state.refresh)
  const installedImages = (session?.imageAssets?.images ?? [])
    .map((image) => image.name)
    .join(' ')
  useEffect(() => {
    void refreshPreviewAssets()
  }, [refreshPreviewAssets, installedImages])
  const ensureFaces = useFontFaceStore((state) => state.ensureFaces)
  const documentFamilies = [
    ...new Set(
      documentFonts(configuration)
        .map((font) => font?.family)
        .filter((family): family is string => Boolean(family))
    )
  ]
    .sort()
    .join(' ')
  useEffect(() => {
    void ensureFaces(documentFamilies ? documentFamilies.split(' ') : [])
  }, [ensureFaces, documentFamilies])
  const canUndo = useDraftStore((state) => state.past.length > 0)
  const canRedo = useDraftStore((state) => state.future.length > 0)
  const undo = useDraftStore((state) => state.undo)
  const redo = useDraftStore((state) => state.redo)
  const liveSelection = selectedIds.filter((id) => findWidget(configuration, id))
  const selectedExists =
    liveSelection.length > 0 ||
    (selection?.type === 'widget' && Boolean(findWidget(configuration, selection.id)))
  const dismissed = useStartStore((state) => state.dismissed)
  const resetStart = useStartStore((state) => state.reset)
  const hasConfiguration = Boolean(configuration)
  useEffect(() => {
    if (!hasConfiguration) resetStart()
  }, [hasConfiguration, resetStart])
  const showStarters = Boolean(display && configuration) && !dismissed && isEmptyDashboard(configuration)

  return (
    <Card className="flex h-full w-full flex-col bg-background/70">
      <CardHeader className="flex-none gap-2 py-3">
        <CardTitle className="sr-only">{t('canvas.displayPreview.displayPreview')}</CardTitle>
        <div className="flex h-8 items-center gap-3">
          {configuration ? <ToolbarTabs /> : <div className="flex-1" />}
          <div className="flex flex-none gap-1">
            <Button className="size-8 p-0" variant="outline" disabled={!canUndo} title={t('canvas.displayPreview.undoCmdCtrlZ')} onClick={() => undo()}>
              <Undo2 className="size-4" aria-hidden />
              <span className="sr-only">{t('canvas.displayPreview.undo')}</span>
            </Button>
            <Button className="size-8 p-0" variant="outline" disabled={!canRedo} title={t('canvas.displayPreview.redoShiftCmdCtrlZ')} onClick={() => redo()}>
              <Redo2 className="size-4" aria-hidden />
              <span className="sr-only">{t('canvas.displayPreview.redo')}</span>
            </Button>
            <Button
              className="size-8 p-0"
              variant="outline"
              disabled={!selectedExists}
              title={t('canvas.displayPreview.duplicateTheSelectionCmdCtrl')}
              onClick={() => {
                if (!display) return
                withEditGroup(() => {
                  const added = liveSelection
                    .map((id) => duplicateWidget({ type: 'widget', id }, display))
                    .filter((entry): entry is { type: 'widget'; id: string } => entry?.type === 'widget')
                  if (added.length > 0) selectMany(added.map((entry) => entry.id))
                })
              }}
            >
              <Copy className="size-4" aria-hidden />
              <span className="sr-only">{t('canvas.displayPreview.duplicate')}</span>
            </Button>
            <Button
              className="size-8 p-0 text-red-400 hover:text-red-300"
              variant="outline"
              disabled={!selectedExists}
              title={t('canvas.displayPreview.deleteTheSelectionDelete')}
              onClick={() => {
                if (liveSelection.length > 0) deleteSelection(liveSelection)
                else select(undefined)
              }}
            >
              <Trash2 className="size-4" aria-hidden />
              <span className="sr-only">{t('common.delete')}</span>
            </Button>
          </div>
        </div>
        {configuration ? <ArrangeToolbar /> : null}
      </CardHeader>
      <CardContent className="@container/preview flex min-h-0 flex-1 flex-col gap-2 px-4 pb-4">
        <div className="flex min-h-0 flex-1 gap-2">
          <ToolPalette enabled={Boolean(display && configuration)} />
          <div
            className="flex min-h-0 min-w-0 flex-1 items-center justify-center"
            style={{ containerType: 'size' }}
          >
            <div
              className="relative overflow-hidden rounded-md border bg-black shadow-2xl"
              style={
                display && configuration
                  ? {
                      width: `min(100cqw, calc(100cqh * ${display.width / display.height}))`,
                      aspectRatio: `${display.width} / ${display.height}`
                    }
                  : { width: '100%', height: '100%' }
              }
            >
              {display && configuration ? (
                <Widgets configuration={configuration} display={display} />
              ) : (
                <EmptyCanvas />
              )}
              {showStarters && display && configuration ? (
                <StarterOverlay board={configuration.board} display={display} />
              ) : null}
            </div>
          </div>
        </div>
        {display && configuration ? <CanvasStatusBar display={display} /> : null}
      </CardContent>
    </Card>
  )
}
