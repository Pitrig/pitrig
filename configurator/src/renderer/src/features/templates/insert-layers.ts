import { freshWidgetIds, layersOf, screenWidgetsOf, widgetsOf } from '@shared/configuration-access'
import {
  MAXIMUM_SHARED_LAYERS,
  type ScreenConfiguration,
  type SharedLayerConfiguration,
  type WidgetConfiguration
} from '@shared/configuration-schema'
import { type DeviceConfiguration } from '@shared/device'

function shifted(widget: WidgetConfiguration, x: number, y: number): WidgetConfiguration {
  const copy = freshWidgetIds(structuredClone(widget))
  if (copy.placement) {
    copy.placement.x = (copy.placement.x ?? 0) + x
    copy.placement.y = (copy.placement.y ?? 0) + y
  }
  return copy
}

function freeLayerId(taken: Set<string>): string {
  for (let index = 1; ; index += 1) {
    const id = `shared${index}`
    if (!taken.has(id)) return id
  }
}

export function importedLayers(
  source: DeviceConfiguration,
  existing: readonly SharedLayerConfiguration[],
  added: readonly ScreenConfiguration[],
  renamed: ReadonlyMap<string, string>,
  takenIds: Set<string>
): SharedLayerConfiguration[] {
  const layers: SharedLayerConfiguration[] = []
  for (const layer of layersOf(source)) {
    const entries = (layer.screens ?? []).flatMap((entry) => {
      const screen = entry.screen === undefined ? undefined : renamed.get(entry.screen)
      return screen ? [{ ...entry, screen }] : []
    })
    if (entries.length === 0) continue
    if (existing.length + layers.length < MAXIMUM_SHARED_LAYERS) {
      const id = freeLayerId(takenIds)
      takenIds.add(id)
      layers.push({
        id,
        screens: entries,
        widgets: widgetsOf(layer).map((widget) => freshWidgetIds(structuredClone(widget)))
      })
      continue
    }
    for (const entry of entries) {
      const screen = added.find((candidate) => candidate.id === entry.screen)
      if (!screen) continue
      const copies = widgetsOf(layer).map((widget) => shifted(widget, entry.x ?? 0, entry.y ?? 0))
      screen.widgets = [...widgetsOf(screen), ...copies]
    }
  }
  for (const layer of layers) {
    for (const widget of screenWidgetsOf(layer)) {
      if (!('action' in widget) || widget.action?.type !== 'goto_screen') continue
      const mapped = widget.action.screen === undefined ? undefined : renamed.get(widget.action.screen)
      if (mapped) widget.action = { ...widget.action, screen: mapped }
      else delete widget.action
    }
  }
  return layers
}
