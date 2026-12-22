import { layersOf, screensOf, surfacesOf, widgetsOf, type WidgetSurface } from '@shared/configuration-access'
import {
  MAXIMUM_SHARED_LAYERS,
  WIDGET_ID_CAPACITY,
  type LayerScreen,
  type SharedLayerConfiguration
} from '@shared/configuration-schema'
import { type DeviceConfiguration } from '@shared/device'
import { mutateDraftConfiguration } from '@/features/device/draft/mutate-draft'
import { capacityOf } from './capacity'
import { forgetSlotsIn } from './references'
import { ensureScreen } from './screens'
import { copyOrderOf } from './selection-tree'
import { pushOnTop } from './stacking'
import { useDashboardEditorStore } from './store'
import { useDraftStore } from '@/features/device/draft/draft-store'

function takenIds(configuration: DeviceConfiguration | undefined): Set<string> {
  return new Set(
    [...screensOf(configuration), ...layersOf(configuration)].flatMap((surface) =>
      surface.id ? [surface.id] : []
    )
  )
}

function freeLayerId(configuration: DeviceConfiguration): string {
  const taken = takenIds(configuration)
  for (let index = 1; ; index += 1) {
    const id = `shared${index}`
    if (!taken.has(id)) return id
  }
}

export function ensureSurface(configuration: DeviceConfiguration): {
  surface: WidgetSurface
  cap: number
} {
  const { activeLayerIndex } = useDashboardEditorStore.getState()
  const layer =
    activeLayerIndex === undefined ? undefined : configuration.dashboard?.shared_layers?.[activeLayerIndex]
  const surface = layer ?? ensureScreen(configuration)
  return { surface, cap: surfaceCapacity(configuration, surface) }
}

function surfaceCapacity(configuration: DeviceConfiguration, surface: WidgetSurface): number {
  const screenIndex = surfacesOf(configuration).indexOf(surface)
  return capacityOf(configuration, { screenIndex, path: [] })
}

export function addSharedLayer(): void {
  let added: number | undefined
  mutateDraftConfiguration((configuration) => {
    const screen = ensureScreen(configuration)
    const layers = ((configuration.dashboard ??= {}).shared_layers ??= [])
    if (layers.length >= MAXIMUM_SHARED_LAYERS) return false
    layers.push({ id: freeLayerId(configuration), screens: [{ screen: screen.id }], widgets: [] })
    added = layers.length - 1
    return true
  })
  if (added !== undefined) useDashboardEditorStore.getState().setActiveLayer(added)
}

export function deleteSharedLayer(index: number): void {
  const deleted = mutateDraftConfiguration((configuration) => {
    const layers = configuration.dashboard?.shared_layers
    const removed = layers?.[index]
    if (!layers || !removed) return false
    layers.splice(index, 1)
    forgetSlotsIn(configuration, widgetsOf(removed))
    if (layers.length === 0) delete configuration.dashboard?.shared_layers
    return true
  })
  if (deleted) {
    const editor = useDashboardEditorStore.getState()
    editor.setActiveScreen(editor.activeScreenIndex)
  }
}

export function renameSharedLayer(index: number, name: string): boolean {
  const trimmed = name.trim()
  const configuration = useDraftStore.getState().draft
  const layer = layersOf(configuration)[index]
  if (!layer || trimmed.length === 0 || trimmed === layer.id) return false
  if (new TextEncoder().encode(trimmed).byteLength >= WIDGET_ID_CAPACITY) return false
  if (takenIds(configuration).has(trimmed)) return false
  return mutateDraftConfiguration((next) => {
    const target = next.dashboard?.shared_layers?.[index]
    if (!target) return false
    target.id = trimmed
    return true
  })
}

function mutateLayer(
  index: number,
  mutation: (layer: SharedLayerConfiguration) => boolean | void
): boolean {
  return mutateDraftConfiguration((configuration) => {
    const layer = configuration.dashboard?.shared_layers?.[index]
    return layer ? mutation(layer) : false
  })
}

export function showLayerOnScreen(index: number, screen: string, shown: boolean): boolean {
  return mutateLayer(index, (layer) => {
    const entries = (layer.screens ??= [])
    const at = entries.findIndex((entry) => entry.screen === screen)
    if (shown && at < 0) entries.push({ screen })
    else if (!shown && at >= 0 && entries.length > 1) entries.splice(at, 1)
    else return false
    return true
  })
}

export function setLayerOffset(index: number, screen: string, offset: Partial<LayerScreen>): boolean {
  return mutateLayer(index, (layer) => {
    const entry = layer.screens?.find((candidate) => candidate.screen === screen)
    if (!entry) return false
    for (const axis of ['x', 'y'] as const) {
      if (!(axis in offset)) continue
      const value = offset[axis]
      if (value === undefined || value === 0) delete entry[axis]
      else entry[axis] = Math.round(value)
    }
    return true
  })
}

export function moveWidgetsToSurface(ids: readonly string[], layerIndex: number | undefined): boolean {
  const { activeScreenIndex } = useDashboardEditorStore.getState()
  return mutateDraftConfiguration((configuration) => {
    const screen = screensOf(configuration)[activeScreenIndex]
    const layer = layerIndex === undefined ? undefined : configuration.dashboard?.shared_layers?.[layerIndex]
    const from = layerIndex === undefined ? layersOf(configuration) : screen ? [screen] : []
    const to: WidgetSurface | undefined = layerIndex === undefined ? screen : layer
    if (!to) return false
    const cap = surfaceCapacity(configuration, to)
    const order = copyOrderOf(configuration, ids)
    let moved = false
    for (const source of from) {
      const shared = layerIndex === undefined ? source : to
      const entry = (shared as SharedLayerConfiguration).screens?.find(
        (candidate) => candidate.screen === screen?.id
      )
      const sign = layerIndex === undefined ? 1 : -1
      const leaving = order
        .flatMap((id) => widgetsOf(source).filter((widget) => widget.id === id))
        .slice(0, Math.max(0, cap - widgetsOf(to).length))
      if (leaving.length === 0) continue
      for (const widget of leaving) {
        if (widget.placement) {
          widget.placement.x = (widget.placement.x ?? 0) + sign * (entry?.x ?? 0)
          widget.placement.y = (widget.placement.y ?? 0) + sign * (entry?.y ?? 0)
        }
        pushOnTop((to.widgets ??= []), widget)
      }
      source.widgets = widgetsOf(source).filter((widget) => !leaving.includes(widget))
      moved = true
    }
    return moved
  })
}
