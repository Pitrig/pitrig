import { descendantsOf } from '@shared/configuration-access'
import { findWidget } from '../dashboard-editor'
import { outermostOf } from './selection-tree'
import type { ScaleSubject } from '../editor/geometry-commands'
import { contentArea } from './preview-geometry-paint'
import { containerAt, intersects, type Follower, type Placement } from './canvas-geometry'
import type { SnapField, SnapPreferences } from './snapping'
import { snapMode, type CanvasContext } from './canvas-gesture-context'
import { useDeviceStore } from '@/features/device/device-store'

export function preferences(
  context: CanvasContext,
  event: { metaKey: boolean; ctrlKey: boolean }
): SnapPreferences {
  return {
    grid: context.snap.snapToGrid ? context.gridSize : 0,
    tolerance: context.snap.tolerancePx / context.view.zoom,
    widgets: context.snap.snapToWidgets,
    spacing: context.snap.snapToSpacing,
    mode: snapMode(event)
  }
}

export function snapField(
  context: CanvasContext,
  levelId: string | undefined,
  excluded: ReadonlySet<string>
): SnapField {
  const siblings = context.layers
    .filter((layer) => layer.parentId === levelId)
    .map((layer) => layer.configuration.id)
    .filter((id): id is string => id !== undefined && !excluded.has(id) && !context.hidden[id])
    .map((id) => ({ id, box: context.placements.get(id) }))
    .filter((entry): entry is { id: string; box: Placement } => entry.box !== undefined)
  const container =
    levelId === undefined ? undefined : findWidget(context.configuration, levelId)?.widget
  const bounds = levelId === undefined ? undefined : context.placements.get(levelId)
  if (!container || !bounds) {
    return {
      siblings,
      bounds: { x: 0, y: 0, width: context.display.width, height: context.display.height }
    }
  }
  return {
    siblings,
    bounds,
    inner: contentArea(bounds, container.border?.width_px ?? 0, container.padding)
  }
}

export function unlockedVisible(context: CanvasContext, id: string): boolean {
  return !context.locked[id] && !context.hidden[id]
}

export function moveFollowers(
  context: CanvasContext,
  ids: readonly string[],
  primaryId: string
): Follower[] {
  const order = new Map<string, number>()
  context.layers.forEach((layer, index) => {
    const id = layer.configuration.id
    if (id !== undefined && !order.has(id)) order.set(id, index)
  })
  const depth = (id: string): number => order.get(id) ?? Number.MAX_SAFE_INTEGER
  return ids
    .filter((id) => id !== primaryId && unlockedVisible(context, id))
    .map((id) => ({ id, placement: context.placements.get(id) }))
    .filter((entry): entry is Follower => entry.placement !== undefined)
    .sort((first, second) => depth(first.id) - depth(second.id))
}

export function excludedFrom(movedId: string, followers: readonly Follower[]): Set<string> {
  const widget = findWidget(useDeviceStore.getState().draft, movedId)?.widget
  const excluded = new Set(
    (widget ? descendantsOf(widget) : [])
      .map((entry) => entry.id)
      .filter((entry): entry is string => entry !== undefined)
  )
  excluded.add(movedId)
  for (const follower of followers) excluded.add(follower.id)
  return excluded
}

function holds(box: Placement | undefined, point: { x: number; y: number }): boolean {
  return (
    box !== undefined &&
    point.x >= box.x &&
    point.y >= box.y &&
    point.x <= box.x + box.width &&
    point.y <= box.y + box.height
  )
}

export function landingLevel(
  context: CanvasContext,
  box: Placement | undefined,
  excluded: ReadonlySet<string>,
  followers: number,
  parent: string | undefined,
  pointer: { x: number; y: number }
): string | undefined {
  if (!box || followers > 0) return parent
  const found = containerAt(
    context.layers,
    context.placements,
    box,
    excluded,
    context.locked,
    context.hidden
  )
  if (found !== undefined) return holds(context.placements.get(found), pointer) ? found : parent
  const parentBox = parent === undefined ? undefined : context.placements.get(parent)
  return parentBox !== undefined && intersects(box, parentBox) ? parent : undefined
}

export function resizeSubjects(
  context: CanvasContext,
  ids: readonly string[]
): ScaleSubject[] {
  const draft = useDeviceStore.getState().draft
  return outermostOf(draft, ids.filter((id) => unlockedVisible(context, id)))
    .map((id) => {
      const location = findWidget(draft, id)
      const box = context.placements.get(id)
      if (!location || !box) return undefined
      return {
        id,
        original: JSON.parse(JSON.stringify(location.widget)) as ScaleSubject['original'],
        box
      }
    })
    .filter((subject): subject is ScaleSubject => subject !== undefined)
}
