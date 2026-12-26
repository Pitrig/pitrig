import { t } from '@shared/ui-text'
import { useDashboardEditorStore } from '../dashboard-editor'
import { ClippedAwayOutlines, TapTargets } from './CanvasDecorations'
import { GapOverlay, GuideOverlay, LockBadge, SelectionFrame, TargetOutline } from './CanvasOverlays'
import { type Placement, marqueeBounds } from './canvas-geometry'
import { type CanvasContext, type GestureHandlers, drawnBox } from './gestures/canvas-gesture-context'
import { type CanvasPress, selectedFrame } from './gestures/use-canvas-press'
import { SlotOutline } from './SlotOutline'

export function CanvasFeedback({
  context,
  gestures,
  screenScale,
  onResize,
  children
}: {
  context: CanvasContext
  gestures: GestureHandlers
  screenScale: number
  onResize: CanvasPress['beginResize']
  children: React.ReactNode
}): React.JSX.Element {
  const { configuration, display, layers, locked, placements, selectedIds, selection, view } = context
  const selectedPlacements = selectedIds
    .map((id) => placements.get(id))
    .filter((placement): placement is Placement => placement !== undefined)
  const primaryLocked = selection?.type === 'widget' ? Boolean(locked[selection.id]) : false
  const frame = selectedFrame(context)
  const band = gestures.marquee ? marqueeBounds(gestures.marquee) : undefined
  const drawing = gestures.draw ? drawnBox(gestures.draw.start, gestures.draw.current) : undefined
  const lockedPlacement = gestures.hoverLocked ? placements.get(gestures.hoverLocked) : undefined
  const highlightedBoxes = gestures.feedback.highlighted
    .map((id) => placements.get(id))
    .filter((box): box is Placement => box !== undefined)

  return (
    <>
      <ClippedAwayOutlines
        layers={layers}
        placements={placements}
        hidden={context.hidden}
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
      <SlotOutline configuration={configuration} placements={placements} scale={screenScale} top={view.panY} right={view.panX + display.width / view.zoom} />
      <GuideOverlay guides={gestures.feedback.guides} zoom={view.zoom} />
      <GapOverlay gaps={gestures.feedback.gaps} zoom={view.zoom} />
      {frame.placement && !primaryLocked ? (
        <SelectionFrame
          placement={frame.placement}
          scale={screenScale}
          group={frame.group}
          onResize={onResize}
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
          onUnlock={() => useDashboardEditorStore.getState().toggleLocked(gestures.hoverLocked as string)}
        />
      ) : null}
      {children}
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
    </>
  )
}
