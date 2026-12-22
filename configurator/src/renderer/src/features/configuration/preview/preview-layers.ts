import { pagesOf, stackOrder, widgetsOf, type WidgetParent } from '@shared/configuration-access'
import type { WidgetConfiguration } from '@shared/configuration-schema'

import { completePlacement } from '../dashboard-editor'
import { clipsChildren, intersection, visibleSlotPage, type Placement, type PreviewLayer } from './canvas-geometry'
import { bordersContent, cornerRadii, outlineRadius, squareFill } from './preview-geometry-paint'
import { SCREEN_BACKGROUND } from './preview-theme'

type Cut = Pick<PreviewLayer, 'clip' | 'outlines'>

export interface PaintStep {
  key: string
  layer: PreviewLayer
  part?: 'under' | 'over'
}

function cutInside(widget: WidgetConfiguration, box: Placement | undefined, around: Cut): Cut {
  const outlined = widget.type === 'shape' && squareFill(widget)
  if (!box || !(outlined || clipsChildren(widget))) return around
  return {
    clip: around.clip ? intersection(around.clip, box) : box,
    outlines: outlined
      ? [
          ...around.outlines,
          { ...box, ...cornerRadii(outlineRadius(widget, box), box.width, box.height) }
        ]
      : around.outlines
  }
}

export function flattenScreen(
  screen: WidgetParent | undefined,
  slotPage: Record<string, number>,
  background: string = SCREEN_BACKGROUND,
  origin: { x: number; y: number } = { x: 0, y: 0 }
): PreviewLayer[] {
  const emit = (
    parent: WidgetParent,
    offsetX: number,
    offsetY: number,
    cut: Cut,
    parentId: string | undefined,
    ancestors: readonly WidgetConfiguration[]
  ): PreviewLayer[] =>
    stackOrder(widgetsOf(parent)).flatMap(({ widget, index }) => {
      const layer: PreviewLayer = {
        configuration: widget,
        zIndex: widget.z_index ?? 0,
        configurationOrder: index,
        parentId,
        ancestors,
        offsetX,
        offsetY,
        ...cut,
        behind: background
      }
      const box = completePlacement(widget.placement)
      const left = offsetX + (box?.x ?? 0)
      const top = offsetY + (box?.y ?? 0)
      const inside = (owner: WidgetParent): PreviewLayer[] =>
        emit(owner, left, top, cutInside(widget, box && { ...box, x: left, y: top }, cut),
             widget.id, [...ancestors, widget])
      if (widget.type === 'shape') return [layer, ...inside(widget)]
      if (widget.type !== 'slot') return [layer]
      const page = pagesOf(widget)[visibleSlotPage(widget, slotPage)]
      return page ? [layer, ...inside(page)] : [layer]
    })
  return screen ? emit(screen, origin.x, origin.y, { outlines: [] }, undefined, []) : []
}

function coversItsWidgets(widget: WidgetConfiguration): boolean {
  return (
    widget.type === 'shape' &&
    widgetsOf(widget).length > 0 &&
    (bordersContent(widget) || Boolean(widget.title?.text))
  )
}

export function paintSteps(layers: readonly PreviewLayer[]): PaintStep[] {
  const steps: PaintStep[] = []
  const open: { key: string; layer: PreviewLayer }[] = []
  const closeOutside = (around: readonly WidgetConfiguration[]): void => {
    for (let last = open.at(-1); last && !around.includes(last.layer.configuration); last = open.at(-1)) {
      steps.push({ key: `over:${last.key}`, layer: last.layer, part: 'over' })
      open.pop()
    }
  }
  for (const [index, layer] of layers.entries()) {
    closeOutside(layer.ancestors ?? [])
    const key = layer.configuration.id ?? String(index)
    const covers = coversItsWidgets(layer.configuration)
    steps.push({ key, layer, part: covers ? 'under' : undefined })
    if (covers) open.push({ key, layer })
  }
  closeOutside([])
  return steps
}
