import { descendantsOf } from '@shared/configuration-access'
import { findWidget, parentContainerId } from '../../dashboard-editor'
import { ancestorsOf } from '../../editor/document'
import { outermostOf } from '../../editor/selection-tree'
import type { ScaleSubject } from '../../editor/geometry-commands'
import { contentArea } from '../preview-geometry-paint'
import {
  containerAt,
  covers,
  intersects,
  type Follower,
  type Interaction,
  type Placement,
  type PreviewLayer
} from '../canvas-geometry'
import type { SnapField, SnapPreferences } from './snapping'
import { snapMode, type CanvasContext } from './canvas-gesture-context'
import { unseenLayers } from '../canvas-layer-state'
import { useDraftStore } from '@/features/device/draft/draft-store'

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

function unlockedVisible(context: CanvasContext, id: string): boolean {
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

interface MoveLead extends Follower {
  level: string | undefined
  followers: Follower[]
}

export function moveLead({ target, placement, level, followers }: Interaction): MoveLead {
  const pressed = { id: target.type === 'widget' ? target.id : '', placement }
  const draft = useDraftStore.getState().draft
  const location = findWidget(draft, pressed.id)
  const around = new Set((location ? ancestorsOf(draft, location) : []).map(({ id }) => id))
  const container = followers.find(({ id }) => around.has(id))
  if (!container) return { ...pressed, level, followers }
  return {
    ...container,
    level: parentContainerId(draft, { type: 'widget', id: container.id }),
    followers: [pressed, ...followers.filter((follower) => follower !== container)]
  }
}

export function excludedFrom(movedId: string, followers: readonly Follower[]): Set<string> {
  const widget = findWidget(useDraftStore.getState().draft, movedId)?.widget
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

export function containerUnder(
  context: CanvasContext,
  box: Placement,
  layers: readonly PreviewLayer[] = context.layers,
  excluded: ReadonlySet<string> = new Set()
): string | undefined {
  const { hidden } = unseenLayers(context)
  const shown = layers.filter(({ configuration: { id } }) => !hidden.has(id ?? ''))
  return containerAt(shown, context.placements, box, excluded, context.locked, context.hidden)
}

function entered(
  context: CanvasContext,
  start: Placement,
  parent: string | undefined,
  staying: boolean
): PreviewLayer[] {
  const home = context.layers.find(({ configuration: { id } }) => id !== undefined && id === parent)
  const outer = home ? [...(home.ancestors ?? []), home.configuration] : []
  return context.layers.filter(({ configuration, ancestors = [] }) => {
    if (staying && !ancestors.some(({ id }) => id === parent)) return false
    const paged = [...ancestors, configuration].some(({ type }) => type === 'slot')
    if (outer.includes(configuration) || (!home && !paged)) return true
    return !covers(context.placements.get(configuration.id ?? ''), start)
  })
}

export function landingLevel(
  context: CanvasContext,
  start: Placement,
  box: Placement | undefined,
  excluded: ReadonlySet<string>,
  followers: number,
  parent: string | undefined,
  pointer: { x: number; y: number }
): string | undefined {
  if (!box || followers > 0) return parent
  const parentBox = parent === undefined ? undefined : context.placements.get(parent)
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const staying = holds(parentBox, pointer) || holds(parentBox, middle)
  const found = containerUnder(context, box, entered(context, start, parent, staying), excluded)
  if (found !== undefined) return holds(context.placements.get(found), pointer) ? found : parent
  return staying || (parentBox !== undefined && intersects(box, parentBox)) ? parent : undefined
}

export function resizeSubjects(
  context: CanvasContext,
  ids: readonly string[]
): ScaleSubject[] {
  const draft = useDraftStore.getState().draft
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
