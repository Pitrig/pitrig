import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type DeviceConfiguration, type DisplayDescriptor } from '@shared/device'
import { GapOverlay, GridOverlay, GuideOverlay, LockBadge, SelectionFrame, TargetOutline } from './CanvasOverlays'
import { DragBadge } from './gestures/DragBadge'
import { SlotOutline } from './SlotOutline'
import { useShownPages } from './slot-peek-store'
import { CanvasContextMenu } from './ContextMenu'
import { flattenScreen } from './preview-layers'
import { useCanvasSurface } from './shared-layer-preview'
import { WidgetLayers } from './widgets/WidgetLayers'
import { type WidgetSelection, absolutePlacements, useDashboardEditorStore } from '../dashboard-editor'
import { type Placement, logicalPoint, marqueeBounds } from './canvas-geometry'
import { useHiddenLayers, useOpenedSlot } from './canvas-layer-state'
import { useLiveRevision } from '@/features/telemetry/live-telemetry'
import { canvasValues } from './values/preview-values'
import { useSampleValuesStore } from './values/sample-values-store'
import { resolveGridSize, useSnapStore } from '../editor/snap-store'
import { drawnBox, unionOf, type CanvasContext, type Press } from './gestures/canvas-gesture-context'
import { useCanvasGestures } from './gestures/use-canvas-gestures'
import { useCanvasInsert } from './gestures/use-canvas-insert'
import { useCanvasView } from './use-canvas-view'
import { useScreenScale } from './use-screen-scale'
import { openContainer, usePressAt } from './gestures/gesture-pick'
import { isPrimaryPress } from './platform-keys'
import { CanvasWidgetLayer } from './CanvasWidgetLayer'
import { ClippedAwayOutlines, ContainerHints, InsertGhost, TapTargets } from './CanvasDecorations'
import { t } from '@shared/ui-text'

export function Widgets({
  configuration,
  display
}: {
  configuration: DeviceConfiguration
  display: DisplayDescriptor
}): React.JSX.Element {
  const svgRef = useRef<SVGSVGElement>(null)
  const selection = useDashboardEditorStore((state) => state.selection)
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const select = useDashboardEditorStore((state) => state.select)
  const extendSelection = useDashboardEditorStore((state) => state.extendSelection)
  const selectMany = useDashboardEditorStore((state) => state.selectMany)
  const activeScreenIndex = useDashboardEditorStore((state) => state.activeScreenIndex)
  const activeLayerIndex = useDashboardEditorStore((state) => state.activeLayerIndex)
  const slotPage = useShownPages()
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  const activeTool = useDashboardEditorStore((state) => state.activeTool)
  const setActiveTool = useDashboardEditorStore((state) => state.setActiveTool)
  const pendingInsert = useDashboardEditorStore((state) => state.pendingInsert)
  const cancelInsert = useDashboardEditorStore((state) => state.cancelInsert)
  const view = useDashboardEditorStore((state) => state.view)
  const locked = useDashboardEditorStore((state) => state.locked)
  const toggleLocked = useDashboardEditorStore((state) => state.toggleLocked)
  const hidden = useDashboardEditorStore((state) => state.hidden)
  const snap = useSnapStore()
  const [menu, setMenu] = useState<{
    x: number
    y: number
    widgetId?: string
    at?: { x: number; y: number }
  }>()
  const revision = useLiveRevision()
  const sampled = useSampleValuesStore((state) => state.enabled)
  const values = useMemo(() => canvasValues(revision, sampled), [revision, sampled])
  const placements = useMemo(() => absolutePlacements(configuration), [configuration])
  const surface = useCanvasSurface(configuration, activeScreenIndex, activeLayerIndex, slotPage)
  const screen = surface.surface
  const screenBackground = surface.background
  const layers = useMemo(
    () => flattenScreen(screen, slotPage, screenBackground),
    [screen, slotPage, screenBackground]
  )
  const effectiveHidden = useHiddenLayers(layers, hidden)
  const { isolated, opened } = useOpenedSlot(configuration, drillIn, slotPage)
  const gridSize = resolveGridSize(snap, display)
  const selectedPlacements = selectedIds
    .map((id) => placements.get(id))
    .filter((placement): placement is Placement => placement !== undefined)
  const primaryPlacement =
    selection?.type === 'widget' ? placements.get(selection.id) : undefined
  const primaryLocked = selection?.type === 'widget' ? Boolean(locked[selection.id]) : false
  const groupPlacement = selectedPlacements.length > 1 ? unionOf(selectedPlacements) : undefined

  const context: CanvasContext = {
    svgRef,
    configuration,
    display,
    layers,
    slotPage,
    values,
    placements,
    gridSize,
    snap,
    view,
    drillIn,
    locked,
    hidden: effectiveHidden,
    selection,
    selectedIds,
    select,
    extendSelection,
    selectMany,
    activeTool,
    setActiveTool
  }

  const pressAt = usePressAt(context)
  const { spaceHeld } = useCanvasView(svgRef, display)
  const screenScale = useScreenScale(svgRef, view)
  const { insertAt, fittedInsert, placePendingInsert, updateGhost } = useCanvasInsert(
    context,
    pendingInsert,
    cancelInsert
  )
  const gestures = useCanvasGestures(context, spaceHeld, placePendingInsert, updateGhost)
  const gesturesRef = useRef(gestures)
  useEffect(() => {
    gesturesRef.current = gestures
  })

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
    [select, selectedIds]
  )

  const beginMove = useCallback(
    (event: React.PointerEvent<SVGElement>, press: Press, placement: Placement): void => {
      const target: WidgetSelection = { type: 'widget', id: press.widget }
      gesturesRef.current.beginInteraction(event, target, 'move', placement, press.click)
    },
    []
  )

  const gestureIdle = useCallback(
    (event: React.PointerEvent): boolean =>
      activeTool === 'select' && !pendingInsert && !spaceHeld && isPrimaryPress(event),
    [activeTool, pendingInsert, spaceHeld]
  )

  const viewWidth = display.width / view.zoom
  const viewHeight = display.height / view.zoom
  const band = gestures.marquee ? marqueeBounds(gestures.marquee) : undefined
  const drawing = gestures.draw ? drawnBox(gestures.draw.start, gestures.draw.current) : undefined
  const lockedPlacement = gestures.hoverLocked ? placements.get(gestures.hoverLocked) : undefined
  const highlightedBoxes = gestures.feedback.highlighted
    .map((id) => placements.get(id))
    .filter((box): box is Placement => box !== undefined)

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
      onPointerDown={gestures.beginBackground}
      onPointerLeave={gestures.leavePointer}
      onDoubleClick={(event) => openContainer(context, event)}
      onContextMenu={(event) => openMenu(event)}
    >
      <rect width={display.width} height={display.height} fill={screenBackground} />
      <WidgetLayers layers={surface.backdrop} values={values} opacity={0.35} />
      {snap.snapToGrid ? <GridOverlay display={display} size={gridSize} zoom={view.zoom} /> : null}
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
        if (id && effectiveHidden[id]) return null
        return (
          <CanvasWidgetLayer
            key={id ?? layer.configurationOrder}
            layer={layer}
            layerIndex={layerIndex}
            placements={placements}
            values={values}
            behind={layer.behind}
            dimmed={isolated !== undefined && id !== isolated && !opened.has(id ?? '')}
            gestureIdle={gestureIdle}
            pressAt={pressAt}
            openMenu={openMenu}
            beginMove={beginMove}
          />
        )
      })}
      <WidgetLayers layers={surface.overlay} values={values} />
      <ClippedAwayOutlines
        layers={layers}
        placements={placements}
        hidden={effectiveHidden}
        zoom={view.zoom}
      />
      <TapTargets layers={layers} placements={placements} zoom={view.zoom} />
      {selectedPlacements.map((placement, index) => (
        <rect
          key={index}
          {...placement}
          fill="none"
          stroke="#38BDF8"
          strokeWidth={1 / view.zoom}
          strokeDasharray={`${4 / view.zoom} ${3 / view.zoom}`}
          pointerEvents="none"
        />
      ))}
      <TargetOutline boxes={highlightedBoxes} zoom={view.zoom} />
      <SlotOutline configuration={configuration} placements={placements} scale={screenScale} top={view.panY} right={view.panX + viewWidth} />
      <GuideOverlay guides={gestures.feedback.guides} zoom={view.zoom} />
      <GapOverlay gaps={gestures.feedback.gaps} zoom={view.zoom} />
      {primaryLocked ? null : groupPlacement ? (
        <SelectionFrame
          placement={groupPlacement}
          scale={screenScale}
          group
          onResize={(event, mode) => {
            if (selection) gestures.beginInteraction(event, selection, mode, groupPlacement)
          }}
        />
      ) : selection && primaryPlacement ? (
        <SelectionFrame
          placement={primaryPlacement}
          scale={screenScale}
          onResize={(event, mode) =>
            gestures.beginInteraction(event, selection, mode, primaryPlacement)
          }
        />
      ) : null}
      {drawing && (drawing.width >= 1 || drawing.height >= 1) ? (
        <rect
          {...drawing}
          fill="#38F5A8"
          fillOpacity={0.1}
          stroke="#38F5A8"
          strokeWidth={1 / view.zoom}
          pointerEvents="none"
        />
      ) : null}
      {gestures.hoverLocked && lockedPlacement ? (
        <LockBadge
          placement={lockedPlacement}
          scale={screenScale}
          label={t('canvas.gesture.unlock', { widget: gestures.hoverLocked })}
          onUnlock={() => toggleLocked(gestures.hoverLocked as string)}
        />
      ) : null}
      {fittedInsert && insertAt ? (
        <InsertGhost fitted={fittedInsert} at={insertAt} background={screenBackground} zoom={view.zoom} />
      ) : null}
      {band && (band.width >= 2 || band.height >= 2) ? (
        <rect
          {...band}
          fill="#38BDF8"
          fillOpacity={0.12}
          stroke="#38BDF8"
          strokeWidth={1 / view.zoom}
          pointerEvents="none"
        />
      ) : null}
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
