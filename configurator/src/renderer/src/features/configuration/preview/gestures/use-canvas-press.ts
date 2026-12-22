import { useLayoutEffect, useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'

import { isTextEntry } from '../../editor/keyboard'
import type { Placement, ResizeMode } from '../canvas-geometry'
import { type CanvasContext, type GestureHandlers, unionOf } from './canvas-gesture-context'
import { type Press, pressUnder } from './gesture-pick'

export interface CanvasPress {
  pressAt: (event: React.MouseEvent, id: string, deep: boolean) => Press | undefined
  beginMove: (event: React.PointerEvent<SVGElement>, id: string) => void
  beginResize: (event: React.PointerEvent<SVGElement>, mode: ResizeMode) => void
  beginBackground: (event: React.PointerEvent<SVGSVGElement>) => void
}

export function selectedFrame({
  selection,
  selectedIds,
  placements
}: Pick<CanvasContext, 'selection' | 'selectedIds' | 'placements'>): {
  placement: Placement | undefined
  group: boolean
} {
  const boxes = selectedIds.flatMap((id) => placements.get(id) ?? [])
  if (boxes.length > 1) return { placement: unionOf(boxes), group: true }
  const placement = selection?.type === 'widget' ? placements.get(selection.id) : undefined
  return { placement, group: false }
}

function leaveTextField(): void {
  const focused = document.activeElement
  if (isTextEntry(focused)) flushSync(() => (focused as HTMLElement).blur())
}

export function useCanvasPress(context: CanvasContext, gestures: GestureHandlers): CanvasPress {
  const latest = useRef({ context, gestures })
  useLayoutEffect(() => {
    latest.current = { context, gestures }
  })
  return useMemo(
    () => ({
      pressAt: (event, id, deep) => pressUnder(latest.current.context, event, id, deep),
      beginMove: (event, id) => {
        leaveTextField()
        const { context, gestures } = latest.current
        const press = pressUnder(context, event, id, event.metaKey || event.ctrlKey)
        const placement = press ? context.placements.get(press.widget) : undefined
        if (!press || !placement) return
        const target = { type: 'widget' as const, id: press.widget }
        gestures.beginInteraction(event, target, 'move', placement, press.click)
      },
      beginResize: (event, mode) => {
        leaveTextField()
        const { context, gestures } = latest.current
        const { placement } = selectedFrame(context)
        if (context.selection && placement) {
          gestures.beginInteraction(event, context.selection, mode, placement)
        }
      },
      beginBackground: (event) => {
        leaveTextField()
        latest.current.gestures.beginBackground(event)
      }
    }),
    []
  )
}
