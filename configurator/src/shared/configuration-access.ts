import {
  MAXIMUM_ARC_WIDGETS,
  MAXIMUM_BAR_WIDGETS,
  MAXIMUM_GRAPH_WIDGETS,
  MAXIMUM_IMAGE_WIDGETS,
  MAXIMUM_INDICATOR_WIDGETS,
  MAXIMUM_SHAPE_WIDGETS,
  MAXIMUM_SLOT_WIDGETS,
  MAXIMUM_TEXT_WIDGETS,
  MAXIMUM_TRACK_MAP_WIDGETS,
  MAXIMUM_TABLE_WIDGETS,
  WIDGET_TYPES
} from './configuration-schema'
import type {
  ApplicationConfiguration,
  ArcWidgetConfiguration,
  BarWidgetConfiguration,
  GraphWidgetConfiguration,
  ImageWidgetConfiguration,
  IndicatorWidgetConfiguration,
  ScreenConfiguration,
  ShapeWidgetConfiguration,
  SharedLayerConfiguration,
  SlotPageConfiguration,
  SlotWidgetConfiguration,
  TextWidgetConfiguration,
  TrackMapWidgetConfiguration,
  TableWidgetConfiguration,
  WidgetConfiguration
} from './configuration-schema'

export type WidgetSurface = ScreenConfiguration | SharedLayerConfiguration

export type WidgetParent = WidgetSurface | ShapeWidgetConfiguration | SlotPageConfiguration

interface LayerOnScreen {
  layer: SharedLayerConfiguration
  index: number
  x: number
  y: number
}

export type FramedWidgetConfiguration =
  | TextWidgetConfiguration
  | ShapeWidgetConfiguration
  | BarWidgetConfiguration
  | ArcWidgetConfiguration
  | IndicatorWidgetConfiguration
  | GraphWidgetConfiguration
  | ImageWidgetConfiguration
  | TrackMapWidgetConfiguration
  | TableWidgetConfiguration

export const WIDGET_POOL_CAPACITIES: Record<WidgetConfiguration['type'], number> = {
  text: MAXIMUM_TEXT_WIDGETS,
  shape: MAXIMUM_SHAPE_WIDGETS,
  bar: MAXIMUM_BAR_WIDGETS,
  arc: MAXIMUM_ARC_WIDGETS,
  indicator: MAXIMUM_INDICATOR_WIDGETS,
  graph: MAXIMUM_GRAPH_WIDGETS,
  image: MAXIMUM_IMAGE_WIDGETS,
  slot: MAXIMUM_SLOT_WIDGETS,
  track_map: MAXIMUM_TRACK_MAP_WIDGETS,
  table: MAXIMUM_TABLE_WIDGETS
}

export function arrayOf<T>(value: readonly T[] | undefined): readonly T[] {
  return Array.isArray(value) ? value : []
}

export function screensOf(
  configuration: ApplicationConfiguration | undefined
): ScreenConfiguration[] {
  const screens = configuration?.dashboard?.screens
  return Array.isArray(screens) ? screens.filter(isRecord) : []
}

export function layersOf(
  configuration: ApplicationConfiguration | undefined
): SharedLayerConfiguration[] {
  const layers = configuration?.dashboard?.shared_layers
  return Array.isArray(layers) ? layers.filter(isRecord) : []
}

export function surfacesOf(configuration: ApplicationConfiguration | undefined): WidgetSurface[] {
  return [...screensOf(configuration), ...layersOf(configuration)]
}

export function layersOnScreen(
  configuration: ApplicationConfiguration | undefined,
  screenId: string | undefined
): LayerOnScreen[] {
  if (screenId === undefined) return []
  return layersOf(configuration).flatMap((layer, index) => {
    const entry = arrayOf(layer.screens).find((candidate) => candidate?.screen === screenId)
    return entry ? [{ layer, index, x: entry.x ?? 0, y: entry.y ?? 0 }] : []
  })
}

export function widgetsOf(parent: WidgetParent | undefined): WidgetConfiguration[] {
  const widgets = parent?.widgets
  return Array.isArray(widgets) ? widgets.filter(isWidget) : []
}

export function pagesOf(widget: SlotWidgetConfiguration | undefined): SlotPageConfiguration[] {
  const pages = widget?.pages
  return Array.isArray(pages) ? pages.filter(isRecord) : []
}

export function childArraysOf(widget: WidgetConfiguration): WidgetConfiguration[][] {
  if (widget.type === 'shape') return [widgetsOf(widget)]
  if (widget.type === 'slot') return pagesOf(widget).map((page) => widgetsOf(page))
  return []
}

export function isContainer(widget: WidgetConfiguration): boolean {
  return widget.type === 'shape' || widget.type === 'slot'
}

export function subtreeHeight(widget: WidgetConfiguration): number {
  const children = childArraysOf(widget).flat()
  if (children.length === 0) return 0
  return 1 + Math.max(...children.map(subtreeHeight))
}

export function stackOrder(
  widgets: readonly WidgetConfiguration[] | undefined
): { widget: WidgetConfiguration; index: number }[] {
  return (Array.isArray(widgets) ? widgets : [])
    .map((widget, index) => ({ widget, index }))
    .sort(
      (left, right) =>
        (left.widget.z_index ?? 0) - (right.widget.z_index ?? 0) || left.index - right.index
    )
}

export function descendantsOf(widget: WidgetConfiguration): WidgetConfiguration[] {
  return [widget, ...childArraysOf(widget).flat().flatMap(descendantsOf)]
}

export function screenWidgetsOf(screen: WidgetSurface | undefined): WidgetConfiguration[] {
  return widgetsOf(screen).flatMap(descendantsOf)
}

export function allWidgetsOf(
  configuration: ApplicationConfiguration | undefined
): WidgetConfiguration[] {
  return surfacesOf(configuration).flatMap(screenWidgetsOf)
}

export function isTextWidget(
  widget: WidgetConfiguration
): widget is TextWidgetConfiguration {
  return widget.type === 'text'
}

export function isNeedleArc(widget: WidgetConfiguration): boolean {
  return widget.type === 'arc' && (widget.mark ?? 'ring') === 'needle'
}

const WIDGET_ID_SUFFIXES = 36 ** 3

let nextWidgetIdSuffix = 0

export function createWidgetId(): string {
  nextWidgetIdSuffix = (nextWidgetIdSuffix + 1) % WIDGET_ID_SUFFIXES
  return `w${Date.now().toString(36)}${nextWidgetIdSuffix.toString(36).padStart(3, '0')}`
}

export function freshWidgetIds(
  widget: WidgetConfiguration
): WidgetConfiguration & { id: string } {
  widget.id = createWidgetId()
  for (const children of childArraysOf(widget)) {
    for (const child of children) freshWidgetIds(child)
  }
  return widget as WidgetConfiguration & { id: string }
}

export function withWidgetIds(
  configuration: ApplicationConfiguration
): ApplicationConfiguration {
  const screens = screensOf(configuration)
  if (screens.length === 0) return configuration
  const layers = configuration.dashboard?.shared_layers
  const used = new Set<string>()
  const unique = (candidate: string | undefined): string => {
    let value = candidate && !used.has(candidate) ? candidate : createWidgetId()
    while (used.has(value)) value = createWidgetId()
    used.add(value)
    return value
  }
  const named = (widget: WidgetConfiguration): WidgetConfiguration => {
    const withId = { ...widget, id: unique(widget.id) }
    if (withId.type === 'slot') {
      return { ...withId, ...(withId.pages ? { pages: pagesOf(withId).map(withIds) } : {}) }
    }
    return withId.type === 'shape' ? withIds(withId) : withId
  }
  const withIds = <T extends WidgetParent>(owner: T): T =>
    owner.widgets ? { ...owner, widgets: widgetsOf(owner).map(named) } : owner
  return {
    ...configuration,
    dashboard: {
      ...configuration.dashboard,
      screens: screens.map((screen, index) => ({
        ...withIds<ScreenConfiguration>(screen),
        id: screen.id ?? `screen${index + 1}`
      })),
      ...(Array.isArray(layers)
        ? { shared_layers: layersOf(configuration).map((layer) => withIds(layer)) }
        : {})
    }
  }
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value))
}

const canonicalSections = new WeakMap<object, string>()

export function canonicalSectionJson(section: unknown): string {
  if (typeof section !== 'object' || section === null) return canonicalJson(section)
  const known = canonicalSections.get(section)
  if (known !== undefined) return known
  const text = canonicalJson(section)
  canonicalSections.set(section, text)
  return text
}

export function configurationsEqual(
  left: ApplicationConfiguration | undefined,
  right: ApplicationConfiguration | undefined
): boolean {
  if (left === right) return true
  if (!left || !right) return false
  return canonicalJson(left) === canonicalJson(right)
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (typeof value !== 'object' || value === null) return value
  const entries = Object.entries(value as Record<string, unknown>)
  entries.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
  return Object.fromEntries(entries.map(([key, item]) => [key, sortKeys(item)]))
}

function isRecord<T>(value: unknown): value is T {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isWidget(value: unknown): value is WidgetConfiguration {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    WIDGET_TYPES.includes((value as WidgetConfiguration).type)
  )
}
