import { moveSelection, scaleWidgets } from '../../editor/geometry-commands'
import { type Draw, type Interaction } from '../canvas-geometry'
import { useDashboardEditorStore } from '../../dashboard-editor'
import { useSnapStore } from '../../editor/snap-store'
import { resolveResize } from './snap-resize'
import { resolveMove } from './snapping'
import { createWidget, defaultToolBox } from '../widget-creation'
import {
  type CanvasContext,
  type Feedback,
  type Modifiers,
  drawnBox,
  minimumDrawnSize
} from './canvas-gesture-context'
import {
  containerUnder,
  excludedFrom,
  landingLevel,
  moveLead,
  preferences,
  snapField
} from './gesture-fields'

function heldAxis(modifiers: Modifiers, dx: number, dy: number): 'x' | 'y' | undefined {
  if (!modifiers.shiftKey) return undefined
  return Math.abs(dx) >= Math.abs(dy) ? 'y' : 'x'
}

export function commitMove(
  context: CanvasContext,
  gesture: Interaction,
  pulledX: number,
  pulledY: number,
  modifiers: Modifiers,
  pointer: { x: number; y: number },
  setFeedback: (feedback: Feedback) => void,
  setDropContainer: (id: string | undefined) => void
): void {
  const held = heldAxis(modifiers, pulledX, pulledY)
  const dx = held === 'x' ? 0 : pulledX
  const dy = held === 'y' ? 0 : pulledY
  const lead = moveLead(gesture)
  const excluded = excludedFrom(lead.id, lead.followers)
  const keeping = modifiers.metaKey || modifiers.ctrlKey
  const loose = { ...lead.placement, x: lead.placement.x + dx, y: lead.placement.y + dy }
  const level = keeping
    ? lead.level
    : landingLevel(context, lead.placement, loose, excluded, lead.followers.length, lead.level, pointer)
  const resolved = resolveMove(
    lead.placement,
    dx,
    dy,
    snapField(context, level, excluded),
    context.display,
    preferences(context, modifiers),
    held
  )
  setFeedback({
    guides: resolved.guides,
    gaps: resolved.gaps,
    highlighted: resolved.highlighted,
    badge: { placement: resolved.placement, mode: 'move' }
  })
  setDropContainer(level === lead.level ? undefined : level)
  moveSelection(
    lead.id,
    resolved.placement,
    {
      x: resolved.placement.x - lead.placement.x,
      y: resolved.placement.y - lead.placement.y
    },
    lead.followers,
    context.display
  )
}

export function commitResize(
  context: CanvasContext,
  gesture: Interaction,
  dx: number,
  dy: number,
  modifiers: Modifiers,
  setFeedback: (feedback: Feedback) => void
): void {
  if (gesture.mode === 'move') return
  const excluded = new Set(gesture.subjects.map((subject) => subject.id))
  const resolved = resolveResize(
    gesture.placement,
    gesture.mode,
    dx,
    dy,
    snapField(context, gesture.level, excluded),
    context.display,
    preferences(context, modifiers),
    { proportional: modifiers.shiftKey, fromCenter: modifiers.altKey }
  )
  setFeedback({
    guides: resolved.guides,
    gaps: resolved.gaps,
    highlighted: resolved.highlighted,
    badge: { placement: resolved.placement, mode: 'resize' }
  })
  scaleWidgets(
    gesture.subjects,
    gesture.placement,
    resolved.placement,
    context.display,
    useSnapStore.getState().scaleContents
  )
}

export function drawLevel(context: CanvasContext, pending: Draw): string | undefined {
  if (pending.tool === 'slot') return undefined
  const box = drawnBox(pending.start, pending.current)
  if (box.width < 1 || box.height < 1) return context.drillIn
  return containerUnder(context, box)
}

export function finishDraw(context: CanvasContext, pending: Draw): void {
  const box = drawnBox(pending.start, pending.current)
  const minimum = minimumDrawnSize(pending.tool)
  const drawn =
    box.width >= minimum.width && box.height >= minimum.height
      ? box
      : defaultToolBox(pending.tool, pending.start, context.display)
  const into = pending.tool === 'slot' ? 'screen' : (containerUnder(context, drawn) ?? 'screen')
  const added = createWidget(pending.tool, context.display, { placement: drawn, into })
  if (added) context.select(added)
  if (!useDashboardEditorStore.getState().toolSticky) context.setActiveTool('select')
}
