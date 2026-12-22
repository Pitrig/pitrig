import { arrayOf } from './configuration-access'
import {
  PIXEL_FIELDS,
  type PixelField,
  type WidgetConfiguration,
  type WidgetPlacement
} from './configuration-schema'
import { fontPlacesOf } from './document-fonts'
import { MAXIMUM_FONT_SIZE_PX } from './font-assets'
import { fieldBounds } from './validate/ranges'
import type { Scale } from './layout-transfer'

const KIND_BOUNDS: Record<PixelField['kind'], { min: number; max: number }> = {
  int32: { min: -2147483648, max: 2147483647 },
  int16: { min: -32768, max: 32767 },
  uint16: { min: 0, max: 65535 }
}

interface Bounds {
  min: number
  max: number
}

interface ScaledField extends PixelField {
  bounds: Bounds
}

const FONT_SIZE = { kind: 'uint16', bounds: { min: 1, max: MAXIMUM_FONT_SIZE_PX } } as const

export function scaleAxis(
  placement: WidgetPlacement,
  origin: 'x' | 'y',
  extent: 'width' | 'height',
  scale: number,
  shift: number
): void {
  const start = placement[origin]
  const size = placement[extent]
  const hasStart = typeof start === 'number' && Number.isFinite(start)
  const hasSize = typeof size === 'number' && Number.isFinite(size)
  const near = hasStart ? start : 0
  const far = near + (hasSize ? size : 0)
  const scaledNear = Math.round(near * scale)
  if (hasStart || shift !== 0) {
    placement[origin] = clampInteger(scaledNear + shift, KIND_BOUNDS.int32.min, KIND_BOUNDS.int32.max)
  }
  if (hasSize) {
    placement[extent] = Math.max(1, Math.round(far * scale) - scaledNear)
  }
}

export function scaleWidgetFields(
  widget: WidgetConfiguration,
  scale: Scale,
  clamped?: (field: PixelField, from: number, to: number) => void
): void {
  const fonts = fontPlacesOf(widget).map(({ path }) => ({ path: `${path}.size_px`, ...FONT_SIZE }))
  for (const field of [...pixelFieldsOf(widget), ...fonts]) {
    scaleField(widget, field, scale, clamped)
  }
}

function pixelFieldsOf(widget: WidgetConfiguration): ScaledField[] {
  return (PIXEL_FIELDS[widget.type] ?? []).flatMap((field) => {
    const { list } = field
    const own = { ...field, bounds: boundsOf(field.owner ?? widget.type, field) }
    if (list === undefined) return [own]
    const entries = (widget as unknown as Record<string, unknown[] | undefined>)[list]
    return arrayOf(entries).map((_, index) => ({ ...own, path: `${list}.${index}.${field.path}` }))
  })
}

function scalesUnset(widget: WidgetConfiguration, path: string): boolean {
  if (widget.type === 'indicator' && path === 'thickness_px') return widget.shape === 'arc'
  return path !== 'title.gap_padding_px'
}

function scaleField(
  widget: WidgetConfiguration,
  field: ScaledField,
  scale: Scale,
  clamped?: (field: PixelField, from: number, to: number) => void
): void {
  const leaf = leafOwner(widget, field.path)
  if (!leaf) return
  const stored = leaf.owner[leaf.key]
  const value = stored ?? (scalesUnset(widget, field.path) ? field.default : undefined)
  if (typeof value !== 'number' || !Number.isFinite(value)) return
  const scaled = Math.round(value * (field.axis ? scale[field.axis] : scale.min))
  const floored = field.floorWhenPositive && value > 0 ? Math.max(1, scaled) : scaled
  const next = clampInteger(floored, field.bounds.min, field.bounds.max)
  if (stored === undefined && next === value) return
  leaf.owner[leaf.key] = next
  if (next !== floored) clamped?.(field, floored, next)
}

function boundsOf(owner: string, field: PixelField): Bounds {
  const kind = KIND_BOUNDS[field.kind]
  const declared = fieldBounds(owner, field.path)
  return {
    min: Math.max(kind.min, declared.min ?? -Infinity),
    max: Math.min(kind.max, declared.max ?? Infinity)
  }
}

function leafOwner(
  source: unknown,
  path: string
): { owner: Record<string, unknown>; key: string } | undefined {
  const steps = path.split('.')
  const key = steps.pop()
  if (key === undefined) return undefined
  let value: unknown = source
  for (const step of steps) {
    if (typeof value !== 'object' || value === null) return undefined
    value = (value as Record<string, unknown>)[step]
  }
  if (typeof value !== 'object' || value === null) return undefined
  return { owner: value as Record<string, unknown>, key }
}

function clampInteger(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum))
}
