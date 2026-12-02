import type {
  SharedLayerConfiguration,
  SlotPageConfiguration,
  SlotWidgetConfiguration,
  WidgetConfiguration,
  WidgetPlacement
} from '@shared/configuration-schema'
import {
  arrayOf,
  childArraysOf,
  descendantsOf,
  layersOf,
  pagesOf,
  screensOf,
  widgetsOf
} from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import { TELEMETRY_CATALOG } from '@shared/telemetry-catalog'
import { t } from '@shared/ui-text'
import { absolutePlacements } from '@/features/configuration/dashboard-editor'

export interface BlockPage {
  number: number
  inLoop: boolean
  caption?: string
}

export interface BlockFrame {
  x: number
  y: number
  width: number
  height: number
}

export interface Block {
  id: string
  name: string
  pages: BlockPage[]
  loop: number
  raised: boolean
  screen?: string
  frame?: BlockFrame
}

const CATEGORIES = [
  'speed_control',
  'engine',
  'transmission',
  'laps_sectors',
  'session_position',
  'fuel_energy',
  'electronics_state',
  'flags_messages',
  'track_weather',
  'motion_physics',
  'tyres',
  'brakes_suspension'
] as const

type BlockCategory = (typeof CATEGORIES)[number]

const GENERATED_ID = /^w[0-9a-z]{11}$/
const SIBLING_TOLERANCE_PX = 2

let categoryOfField: Map<string, string> | undefined

function categoryOf(binding: string): BlockCategory | undefined {
  categoryOfField ??= new Map(TELEMETRY_CATALOG.map((entry) => [entry.name, entry.category]))
  const category = categoryOfField.get(binding)
  return CATEGORIES.find((known) => known === category)
}

function bindingsIn(value: unknown, found: string[]): string[] {
  if (Array.isArray(value)) {
    for (const entry of value) bindingsIn(entry, found)
  } else if (value !== null && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      if (key === 'binding' && typeof entry === 'string') found.push(entry)
      else bindingsIn(entry, found)
    }
  }
  return found
}

function captionOf(page: SlotPageConfiguration): string | undefined {
  const texts = new Set<string>()
  for (const widget of widgetsOf(page).flatMap(descendantsOf)) {
    const text = widget.title?.text?.trim()
    if (text) texts.add(text)
  }
  return texts.size === 1 ? [...texts][0] : undefined
}

function within(inner: WidgetPlacement | undefined, outer: WidgetPlacement | undefined): boolean {
  if (!inner || !outer) return false
  const slack = SIBLING_TOLERANCE_PX
  const [ix, iy, iw, ih] = [inner.x ?? 0, inner.y ?? 0, inner.width ?? 0, inner.height ?? 0]
  const [ox, oy, ow, oh] = [outer.x ?? 0, outer.y ?? 0, outer.width ?? 0, outer.height ?? 0]
  return ix >= ox - slack && iy >= oy - slack && ix + iw <= ox + ow + slack && iy + ih <= oy + oh + slack
}

function nameFromCategories(
  slot: SlotWidgetConfiguration,
  siblings: readonly WidgetConfiguration[]
): BlockCategory | undefined {
  const counts = new Map<BlockCategory, number>()
  const inLoop = pagesOf(slot).filter((page) => page.in_loop !== false)
  const strings: string[] = []
  for (const page of inLoop) {
    bindingsIn(page, strings)
    if (widgetsOf(page).length > 0) continue
    for (const sibling of siblings) {
      if (sibling !== slot && within(sibling.placement, slot.placement)) bindingsIn(sibling, strings)
    }
  }
  for (const binding of strings) {
    const category = categoryOf(binding)
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  let best: BlockCategory | undefined
  let most = 0
  for (const [category, count] of counts) {
    if (count > most) {
      best = category
      most = count
    }
  }
  return best
}

function readable(id: string): string | undefined {
  if (!id || GENERATED_ID.test(id)) return undefined
  const spaced = id.replace(/[_-]/g, ' ').trim()
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : undefined
}

function nameOf(slot: SlotWidgetConfiguration, siblings: readonly WidgetConfiguration[]): string {
  const loop = pagesOf(slot).filter((page) => page.in_loop !== false)
  const captions = loop.map(captionOf)
  const first = captions[0]
  if (first !== undefined && captions.every((caption) => caption !== undefined)) return first
  const category = nameFromCategories(slot, siblings)
  if (category) return t(`controls.blocks.${category}`)
  return readable(slot.id ?? '') ?? t('controls.blocks.other')
}

function frameOn(
  layer: SharedLayerConfiguration | undefined,
  frame: BlockFrame | undefined,
  screens: ReadonlySet<string>
): { screen?: string; frame?: BlockFrame } {
  if (!layer) return {}
  const entry = arrayOf(layer.screens).find((candidate) => candidate?.screen && screens.has(candidate.screen))
  if (!entry?.screen) return {}
  if (!frame) return { screen: entry.screen }
  return { screen: entry.screen, frame: { ...frame, x: frame.x + (entry.x ?? 0), y: frame.y + (entry.y ?? 0) } }
}

function collect(
  parent: readonly WidgetConfiguration[],
  visit: (slot: SlotWidgetConfiguration, siblings: readonly WidgetConfiguration[]) => void
): void {
  for (const widget of parent) {
    if (widget.type === 'slot') visit(widget, parent)
    for (const children of childArraysOf(widget)) collect(children, visit)
  }
}

function areaOf(block: Block): number {
  return block.frame ? block.frame.width * block.frame.height : 0
}

function numbered(blocks: Block[]): Block[] {
  const seen = new Map<string, number>()
  return blocks.map((block) => {
    const count = (seen.get(block.name) ?? 0) + 1
    seen.set(block.name, count)
    return count > 1 ? { ...block, name: `${block.name} ${count}` } : block
  })
}

export function blocksOf(draft: DeviceConfiguration | undefined): Block[] {
  if (!draft) return []
  const placements = absolutePlacements(draft)
  const screenIds = new Set(screensOf(draft).flatMap((screen) => (screen.id ? [screen.id] : [])))
  const blocks: Block[] = []
  const add = (
    slot: SlotWidgetConfiguration,
    siblings: readonly WidgetConfiguration[],
    surface: { screen?: string; layer?: SharedLayerConfiguration }
  ): void => {
    if (!slot.id) return
    const pages = pagesOf(slot).map((page, index): BlockPage => {
      const caption = captionOf(page)
      return { number: index + 1, inLoop: page.in_loop !== false, ...(caption ? { caption } : {}) }
    })
    const placed = placements.get(slot.id)
    const frame = placed ? { x: placed.x, y: placed.y, width: placed.width, height: placed.height } : undefined
    const where = surface.layer
      ? frameOn(surface.layer, frame, screenIds)
      : { screen: surface.screen, frame }
    blocks.push({
      id: slot.id,
      name: nameOf(slot, siblings),
      pages,
      loop: pages.filter((page) => page.inLoop).length,
      raised: pagesOf(slot).some((page) => page.trigger !== undefined && page.trigger !== 'none'),
      ...(where.screen ? { screen: where.screen } : {}),
      ...(where.frame ? { frame: where.frame } : {})
    })
  }
  for (const screen of screensOf(draft)) {
    collect(widgetsOf(screen), (slot, siblings) => add(slot, siblings, { screen: screen.id }))
  }
  for (const layer of layersOf(draft)) {
    collect(widgetsOf(layer), (slot, siblings) => add(slot, siblings, { layer }))
  }
  const sorted = blocks
    .map((block, index) => ({ block, index }))
    .sort(
      (left, right) =>
        Number(right.block.loop > 1) - Number(left.block.loop > 1) ||
        areaOf(right.block) - areaOf(left.block) ||
        left.index - right.index
    )
    .map((entry) => entry.block)
  return numbered(sorted)
}
