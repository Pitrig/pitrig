import { useCallback } from 'react'
import { type DeviceConfiguration, type DisplayDescriptor } from '@shared/device'
import { GridOverlay } from './CanvasOverlays'
import { DragBadge } from './gestures/DragBadge'
import { CanvasContextMenu } from './ContextMenu'
import { WidgetLayers } from './widgets/WidgetLayers'
import { useDashboardEditorStore } from '../dashboard-editor'
import { useCanvasContext } from './use-canvas-context'
import { useCanvasMenu } from './use-canvas-menu'
import { useCanvasGestures } from './gestures/use-canvas-gestures'
import { useCanvasInsert } from './gestures/use-canvas-insert'
import { useCanvasPress } from './gestures/use-canvas-press'
import { useCanvasView } from './use-canvas-view'
import { useScreenScale } from './use-screen-scale'
import { openContainer } from './gestures/gesture-pick'
import { isPrimaryPress } from './platform-keys'
import { CanvasFeedback } from './CanvasFeedback'
import { CanvasWidgetLayers } from './CanvasWidgetLayer'
import { ContainerHints, InsertGhost } from './CanvasDecorations'
import { t } from '@shared/ui-text'

export function Widgets({
  configuration,
  display
}: {
  configuration: DeviceConfiguration
  display: DisplayDescriptor
}): React.JSX.Element {
  const { context, surface } = useCanvasContext(configuration, display)
  const { svgRef, layers, values, view, drillIn, selection, activeTool, snap } = context
  const pendingInsert = useDashboardEditorStore((state) => state.pendingInsert)
  const cancelInsert = useDashboardEditorStore((state) => state.cancelInsert)
  const { menu, openMenu, closeMenu } = useCanvasMenu(context)
  const { spaceHeld } = useCanvasView(svgRef, display)
  const screenScale = useScreenScale(svgRef, view)
  const { insertAt, fittedInsert, placePendingInsert, updateGhost } = useCanvasInsert(
    context,
    pendingInsert,
    cancelInsert
  )
  const gestures = useCanvasGestures(context, spaceHeld, placePendingInsert, updateGhost)
  const press = useCanvasPress(context, gestures)

  const gestureIdle = useCallback(
    (event: React.PointerEvent): boolean =>
      activeTool === 'select' && !pendingInsert && !spaceHeld && isPrimaryPress(event),
    [activeTool, pendingInsert, spaceHeld]
  )

  const viewWidth = display.width / view.zoom
  const viewHeight = display.height / view.zoom
  return (
    <>
    <svg
      ref={svgRef}
      aria-label={t('canvas.previewCanvas.dashboardDisplayPreview')}
      className={`block size-full touch-none select-none ${
        spaceHeld
          ? 'cursor-grab'
          : activeTool === 'select' && !pendingInsert
            ? ''
            : 'cursor-crosshair'
      }`}
      preserveAspectRatio="xMidYMid meet"
      viewBox={`${view.panX} ${view.panY} ${viewWidth} ${viewHeight}`}
      onPointerMove={gestures.movePointer}
      onPointerUp={gestures.finishPointer}
      onPointerCancel={gestures.cancelPointer}
      onPointerDown={press.beginBackground}
      onPointerLeave={gestures.leavePointer}
      onDoubleClick={(event) => openContainer(context, event)}
      onContextMenu={(event) => openMenu(event)}
    >
      <rect width={display.width} height={display.height} fill={surface.background} />
      <WidgetLayers layers={surface.backdrop} values={values} opacity={0.35} />
      {snap.snapToGrid ? <GridOverlay display={display} size={context.gridSize} zoom={view.zoom} /> : null}
      <ContainerHints
        layers={layers}
        selection={selection}
        drillIn={drillIn}
        dropContainer={gestures.dropContainer}
        zoom={view.zoom}
        dragging={Boolean(gestures.interaction || gestures.draw)}
      />
      <CanvasWidgetLayers context={context} press={press} gestureIdle={gestureIdle} openMenu={openMenu} />
      <WidgetLayers layers={surface.overlay} values={values} />
      <CanvasFeedback
        context={context}
        gestures={gestures}
        screenScale={screenScale}
        onResize={press.beginResize}
      >
        {fittedInsert && insertAt ? (
          <InsertGhost fitted={fittedInsert} at={insertAt} background={surface.background} zoom={view.zoom} />
        ) : null}
      </CanvasFeedback>
    </svg>
    <DragBadge feedback={gestures.feedback} />
    {menu ? (
      <CanvasContextMenu
        x={menu.x}
        y={menu.y}
        widgetId={menu.widgetId}
        display={display}
        at={menu.at}
        onClose={closeMenu}
      />
    ) : null}
    </>
  )
}
