import { useCallback, useState } from 'react'
import { type DeviceConfiguration, type DisplayDescriptor } from '@shared/device'
import { GridOverlay } from './CanvasOverlays'
import { DragBadge } from './gestures/DragBadge'
import { CanvasContextMenu } from './ContextMenu'
import { WidgetLayers } from './widgets/WidgetLayers'
import { useDashboardEditorStore } from '../dashboard-editor'
import { logicalPoint } from './canvas-geometry'
import { useOpenedSlot } from './canvas-layer-state'
import { useCanvasContext } from './use-canvas-context'
import { useCanvasGestures } from './gestures/use-canvas-gestures'
import { useCanvasInsert } from './gestures/use-canvas-insert'
import { useCanvasPress } from './gestures/use-canvas-press'
import { useCanvasView } from './use-canvas-view'
import { useScreenScale } from './use-screen-scale'
import { openContainer } from './gestures/gesture-pick'
import { isPrimaryPress } from './platform-keys'
import { CanvasFeedback } from './CanvasFeedback'
import { CanvasWidgetLayer } from './CanvasWidgetLayer'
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
  const { svgRef, layers, slotPage, values, view, drillIn, selection, selectedIds } = context
  const { select, activeTool, snap } = context
  const pendingInsert = useDashboardEditorStore((state) => state.pendingInsert)
  const cancelInsert = useDashboardEditorStore((state) => state.cancelInsert)
  const [menu, setMenu] = useState<{
    x: number
    y: number
    widgetId?: string
    at?: { x: number; y: number }
  }>()
  const { isolated, opened } = useOpenedSlot(configuration, drillIn, slotPage)
  const { spaceHeld } = useCanvasView(svgRef, display)
  const screenScale = useScreenScale(svgRef, view)
  const { insertAt, fittedInsert, placePendingInsert, updateGhost } = useCanvasInsert(
    context,
    pendingInsert,
    cancelInsert
  )
  const gestures = useCanvasGestures(context, spaceHeld, placePendingInsert, updateGhost)
  const press = useCanvasPress(context, gestures)

  const openMenu = useCallback(
    (event: React.MouseEvent, widgetId?: string): void => {
      event.preventDefault()
      event.stopPropagation()
      if (widgetId && !selectedIds.includes(widgetId)) select({ type: 'widget', id: widgetId })
      setMenu({
        x: event.clientX,
        y: event.clientY,
        widgetId,
        at: logicalPoint(svgRef.current, event.clientX, event.clientY)
      })
    },
    [select, selectedIds, svgRef]
  )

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
      {layers.map((layer, layerIndex) => {
        const id = layer.configuration.id
        if (id && context.hidden[id]) return null
        return (
          <CanvasWidgetLayer
            key={id ?? layer.configurationOrder}
            layer={layer}
            layerIndex={layerIndex}
            values={values}
            behind={layer.behind}
            dimmed={isolated !== undefined && id !== isolated && !opened.has(id ?? '')}
            gestureIdle={gestureIdle}
            pressAt={press.pressAt}
            openMenu={openMenu}
            beginMove={press.beginMove}
          />
        )
      })}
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
        onClose={() => setMenu(undefined)}
      />
    ) : null}
    </>
  )
}
