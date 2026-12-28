import { useEffect } from 'react'
import { BOARD_PROFILES } from '@shared/device'
import { CanvasNote } from './CanvasNote'
import { EmptyCanvas } from './EmptyCanvas'
import { StarterOverlay } from './StarterOverlay'
import { useStartStore } from './start-store'
import { isEmptyDashboard } from '@/features/templates/empty-dashboard'
import { documentFonts } from '@shared/document-fonts'
import { useFontFaceStore } from '@/features/font-library/font-face-store'
import { usePreviewAssetStore } from './preview-assets'
import { Widgets } from './PreviewCanvas'
import { EditButtons } from './toolbar/EditButtons'
import { ArrangeToolbar, ToolbarTabs } from './toolbar/PreviewChrome'
import { CanvasStatusBar } from './CanvasStatusBar'
import { ToolPalette } from './ToolPalette'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useBoardOpening } from '@/features/boards/board-link'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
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
  const dismissed = useStartStore((state) => state.dismissed)
  const resetStart = useStartStore((state) => state.reset)
  const hasConfiguration = Boolean(configuration)
  useEffect(() => {
    if (!hasConfiguration) resetStart()
  }, [hasConfiguration, resetStart])
  const opening = useBoardOpening()
  const showStarters = Boolean(display && configuration) && !dismissed && isEmptyDashboard(configuration)

  return (
    <Card className="flex h-full w-full flex-col bg-background/70">
      <CardHeader className="flex-none gap-2 py-3">
        <CardTitle className="sr-only">{t('canvas.displayPreview.displayPreview')}</CardTitle>
        <div className="flex h-8 items-center gap-3">
          {configuration ? <ToolbarTabs /> : <div className="flex-1" />}
          <EditButtons configuration={configuration} display={display} />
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
              {opening !== undefined && display && configuration ? (
                <CanvasNote text={opening} over />
              ) : null}
            </div>
          </div>
        </div>
        {display && configuration ? <CanvasStatusBar display={display} /> : null}
      </CardContent>
    </Card>
  )
}
