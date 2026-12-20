import type { WidgetConfiguration } from '@shared/configuration-schema'
import { findWidget } from './document'
import { mutateDraftConfiguration } from '@/features/device/draft/mutate-draft'

type WidgetType = WidgetConfiguration['type']
type Bag = Record<string, unknown>

const PAINTED_TYPES: readonly WidgetType[] = [
  'text',
  'bar',
  'arc',
  'indicator',
  'graph',
  'image',
  'table',
  'track_map',
  'shape'
]

const STYLE_KEYS: Readonly<Record<string, readonly WidgetType[]>> = {
  border: PAINTED_TYPES,
  padding: PAINTED_TYPES,
  background_color: PAINTED_TYPES,
  background_grad_color: PAINTED_TYPES,
  background_grad_dir: PAINTED_TYPES,
  background_inset_px: PAINTED_TYPES,
  fill_corners: PAINTED_TYPES,
  title: PAINTED_TYPES,
  value: ['text'],
  fill_color: ['bar', 'arc'],
  fill_grad_color: ['bar', 'arc'],
  fill_grad_mid_color: ['bar', 'arc'],
  track_color: ['arc'],
  line_color: ['graph', 'track_map'],
  line_width_px: ['graph', 'track_map'],
  recolor: ['image'],
  recolor_opa: ['image']
}

const NEVER_COPIED: Readonly<Record<string, readonly string[]>> = {
  title: ['text', 'source'],
  value: ['unavailable_text']
}

let copied: Bag | undefined

const isBag = (entry: unknown): entry is Bag => typeof entry === 'object' && entry !== null

function lookOf(key: string, value: unknown): unknown {
  const cloned = structuredClone(value)
  if (!isBag(cloned)) return cloned
  for (const name of NEVER_COPIED[key] ?? []) delete cloned[name]
  return cloned
}

function mergeLook(target: Bag, key: string, value: unknown): void {
  const skipped = NEVER_COPIED[key]
  const current = target[key]
  if (!skipped || !isBag(value) || !isBag(current)) {
    target[key] = value
    return
  }
  const kept = Object.fromEntries(
    skipped.filter((name) => name in current).map((name) => [name, current[name]])
  )
  target[key] = { ...value, ...kept }
}

export function copyStyle(widget: WidgetConfiguration | undefined): boolean {
  if (!widget) return false
  const bag: Bag = {}
  const source = widget as unknown as Bag
  for (const [key, types] of Object.entries(STYLE_KEYS)) {
    if (types.includes(widget.type) && source[key] !== undefined) {
      bag[key] = lookOf(key, source[key])
    }
  }
  copied = bag
  return true
}

export function hasCopiedStyle(): boolean {
  return copied !== undefined
}

export function pasteStyle(ids: readonly string[]): boolean {
  const look = copied
  if (!look) return false
  return mutateDraftConfiguration((configuration) => {
    let changed = false
    for (const id of ids) {
      const widget = findWidget(configuration, id)?.widget
      if (!widget) continue
      const target = widget as unknown as Bag
      for (const [key, types] of Object.entries(STYLE_KEYS)) {
        if (look[key] === undefined || !types.includes(widget.type)) continue
        mergeLook(target, key, structuredClone(look[key]))
        changed = true
      }
    }
    return changed
  })
}
