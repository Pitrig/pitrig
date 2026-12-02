import { isContainer } from '@shared/configuration-access'
import { findWidget, selectionTarget, useDashboardEditorStore } from '../dashboard-editor'
import { type Marquee, type Placement, intersects, marqueeBounds } from './canvas-geometry'
import type { WidgetSelection } from '../dashboard-editor'
import type { CanvasContext } from './canvas-gesture-context'

type Point = { x: number; y: number }

function holds(box: Placement, point: Point): boolean {
  return (
    point.x >= box.x &&
    point.y >= box.y &&
    point.x <= box.x + box.width &&
    point.y <= box.y + box.height
  )
}

export function stackUnder(context: CanvasContext, point: Point): string[] {
  const found: string[] = []
  for (const layer of [...context.layers].reverse()) {
    const id = layer.configuration.id
    const box = id ? context.placements.get(id) : undefined
    if (!id || !box || !holds(box, point) || context.hidden[id] || context.locked[id]) continue
    const target = selectionTarget(context.configuration, id, {
      entered: context.drillIn,
      blocked: (candidate) => Boolean(context.locked[candidate])
    })
    if (target && !found.includes(target)) found.push(target)
  }
  return found
}

export function nextUnder(context: CanvasContext, point: Point): string | undefined {
  const stack = stackUnder(context, point)
  if (stack.length === 0) return undefined
  const selection = useDashboardEditorStore.getState().selection
  const current = selection?.type === 'widget' ? selection.id : undefined
  const index = current === undefined ? -1 : stack.indexOf(current)
  return stack[(index + 1) % stack.length]
}

function layerUnder(event: React.MouseEvent): string | undefined {
  for (const element of document.elementsFromPoint(event.clientX, event.clientY)) {
    const layer = element.closest('[data-layer]')?.getAttribute('data-layer')
    if (layer) return layer
  }
  return undefined
}

export function openContainer(context: CanvasContext, event: React.MouseEvent): void {
  const id = layerUnder(event)
  if (id === undefined) return
  const target = selectionTarget(context.configuration, id, { entered: context.drillIn })
  const opening = target ? findWidget(context.configuration, target)?.widget : undefined
  if (!target || !opening || !isContainer(opening)) return
  useDashboardEditorStore.getState().setDrillIn(target)
  const inside = selectionTarget(context.configuration, id, { entered: target })
  if (inside && inside !== target) context.select({ type: 'widget', id: inside })
}

export function lockedAt(context: CanvasContext, point: Point): string | undefined {
  let found: string | undefined
  for (const layer of context.layers) {
    const id = layer.configuration.id
    const box = id ? context.placements.get(id) : undefined
    if (id && box && context.locked[id] && !context.hidden[id] && holds(box, point)) found = id
  }
  return found
}

export function caughtBy(context: CanvasContext, bounds: Placement): string[] {
  return context.layers
    .map((layer) => layer.configuration.id)
    .filter((id): id is string => Boolean(id) && !context.hidden[id as string] && !context.locked[id as string])
    .filter((id) => {
      const box = context.placements.get(id)
      return box !== undefined && intersects(box, bounds)
    })
}

export function prepareSelection(
  context: CanvasContext,
  target: WidgetSelection,
  extending: boolean
): string | undefined {
  const widget = target.type === 'widget' ? target.id : undefined
  const selected = widget !== undefined && context.selectedIds.includes(widget)
  if (widget !== undefined && extending) {
    if (selected) return widget
    context.extendSelection(widget)
    return undefined
  }
  if (!selected) context.select(target)
  return undefined
}

export function finishMarquee(context: CanvasContext, gesture: Marquee, armed: boolean): void {
  if (!armed) {
    if (!gesture.additive) context.select({ type: 'screen' })
    return
  }
  const caught = caughtBy(context, marqueeBounds(gesture))
  context.selectMany(
    gesture.additive ? [...new Set([...context.selectedIds, ...caught])] : caught
  )
}
