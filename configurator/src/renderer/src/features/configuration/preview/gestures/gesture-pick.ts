import { useCallback, useEffect, useRef } from 'react'

import { isContainer } from '@shared/configuration-access'
import { findWidget, selectionTarget, useDashboardEditorStore } from '../../dashboard-editor'
import { type Interaction, type Marquee, type Placement, intersects, marqueeBounds } from '../canvas-geometry'
import type { WidgetSelection } from '../../dashboard-editor'
import type { CanvasContext, Press } from './canvas-gesture-context'
import { unseenLayers } from '../canvas-layer-state'
import { openedChain } from '../opened-chain'
import { outermostOf } from '../selection-tree'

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

function layersUnder(event: React.MouseEvent): string[] {
  return document
    .elementsFromPoint(event.clientX, event.clientY)
    .map((element) => element.closest('[data-layer]')?.getAttribute('data-layer'))
    .filter((id): id is string => Boolean(id))
}

function layerUnder(context: CanvasContext, event: React.MouseEvent): string | undefined {
  const { layers, drillIn } = context
  const { hidden, empty } = unseenLayers(context)
  const opened = new Set(
    layers
      .filter(({ ancestors = [] }) => ancestors.some(({ id }) => id !== undefined && id === drillIn))
      .map(({ configuration }) => configuration.id)
  )
  let unseen: string | undefined
  let inside: string | undefined
  for (const id of layersUnder(event)) {
    if (id === drillIn && inside !== undefined) return inside
    if (!hidden.has(id) && !empty.has(id)) return id
    unseen ??= id
    if (opened.has(id)) inside ??= id
  }
  return unseen
}

function pressUnder(
  context: CanvasContext,
  event: React.MouseEvent,
  id: string,
  deep: boolean
): Press | undefined {
  const { configuration, drillIn, locked, selectedIds } = context
  const target = selectionTarget(configuration, layerUnder(context, event) ?? id, {
    entered: drillIn,
    deep,
    blocked: (candidate) => Boolean(locked[candidate])
  })
  if (target === undefined) return undefined
  const outermost = outermostOf(configuration, selectedIds)
  const held = layersUnder(event).find(
    (layer) =>
      layer !== target &&
      outermost.includes(layer) &&
      openedChain(configuration, layer).includes(target)
  )
  return held === undefined ? { widget: target } : { widget: held, click: target }
}

export function usePressAt(
  context: CanvasContext
): (event: React.MouseEvent, id: string, deep: boolean) => Press | undefined {
  const latest = useRef(context)
  useEffect(() => {
    latest.current = context
  })
  return useCallback((event, id, deep) => pressUnder(latest.current, event, id, deep), [])
}

export function settlePress(
  context: CanvasContext,
  press: { alt: boolean; toggle?: string; click?: string },
  gesture: Interaction
): void {
  if (press.toggle) {
    context.extendSelection(press.toggle)
    return
  }
  const next =
    press.alt && gesture.mode === 'move' ? nextUnder(context, gesture.start) : press.click
  if (next) context.select({ type: 'widget', id: next })
}

export function openContainer(context: CanvasContext, event: React.MouseEvent): void {
  const id = layerUnder(context, event)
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
