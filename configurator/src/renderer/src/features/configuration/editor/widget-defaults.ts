import {
  type FontSpec,
  type WidgetConfiguration,
  type WidgetPlacement
} from '@shared/configuration-schema'
import type { TableColumn } from '@shared/configuration-schema'
import { type DeviceConfiguration } from '@shared/device'
import { documentFonts } from '@shared/document-fonts'
import { DEFAULT_FONT_FAMILY } from '@shared/font-assets'
import { DEFAULT_TEXT_BINDING } from '@shared/validate/values'

export const DEFAULT_WIDGET_FONT_SIZE_PX = 24
export const DEFAULT_CAPTION_FONT_SIZE_PX = 16
export const DEFAULT_IMAGE_FRAME_MS = 100

function commonest<T>(values: readonly T[]): T | undefined {
  const tally = new Map<T, number>()
  for (const value of values) tally.set(value, (tally.get(value) ?? 0) + 1)
  let best: T | undefined
  let bestCount = 0
  for (const [value, count] of tally) {
    if (count > bestCount) {
      best = value
      bestCount = count
    }
  }
  return best
}

function draftFonts(configuration: DeviceConfiguration | undefined): FontSpec[] {
  return documentFonts(configuration).filter((font): font is FontSpec => font !== undefined)
}

export function draftFontFamily(
  configuration: DeviceConfiguration | undefined,
  preferredFamily?: string
): string {
  const families = draftFonts(configuration)
    .map((font) => font.family)
    .filter((family): family is string => Boolean(family))
  return preferredFamily ?? commonest(families) ?? DEFAULT_FONT_FAMILY
}

export function draftValueFont(
  configuration: DeviceConfiguration | undefined,
  preferredFamily?: string
): FontSpec {
  const family = draftFontFamily(configuration, preferredFamily)
  const sizes = draftFonts(configuration)
    .filter((font) => font.family === family)
    .map((font) => font.size_px)
    .filter((size): size is number => typeof size === 'number' && size > 0)
  return { family, size_px: commonest(sizes) ?? DEFAULT_WIDGET_FONT_SIZE_PX }
}

export const NEW_GRAPH_BINDING = 'vehicle.speed'

export const NEW_WIDGET_SIZE: Record<
  WidgetConfiguration['type'],
  { width: number; height: number }
> = {
  text: { width: 120, height: 64 },
  shape: { width: 160, height: 80 },
  slot: { width: 200, height: 100 },
  bar: { width: 200, height: 24 },
  arc: { width: 120, height: 120 },
  indicator: { width: 240, height: 20 },
  image: { width: 96, height: 96 },
  graph: { width: 200, height: 80 },
  track_map: { width: 240, height: 240 },
  table: { width: 420, height: 300 }
}

export interface NewWidgetExtras {
  font?: FontSpec
  image?: string
  placement?: Required<WidgetPlacement>
  into?: string | 'screen'
}

export const WIDGET_DEFAULTS: Record<
  WidgetConfiguration['type'],
  (
    display: { width: number; height: number },
    extras: NewWidgetExtras
  ) => WidgetConfiguration
> = {
  text: (display, { font }) => ({
    type: 'text',
    sources: [{ binding: DEFAULT_TEXT_BINDING }],
    ...(font ? { value: { font } } : {}),
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.text)
  }),
  shape: (display) => ({
    type: 'shape',
    background_color: '#1E293B',
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.shape)
  }),
  slot: (display) => ({
    type: 'slot',
    pages: [{}, {}],
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.slot)
  }),
  bar: (display) => ({
    type: 'bar',
    background_color: '#1E293B',
    source: { binding: 'vehicle.throttle' },
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.bar)
  }),
  arc: (display) => ({
    type: 'arc',
    source: { binding: 'engine.rpm_percent' },
    track_color: '#1E293B',
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.arc)
  }),
  indicator: (display) => ({
    type: 'indicator',
    source: { binding: 'engine.rpm_percent' },
    off_color: '#1E293B',
    segments: [
      { threshold: 0.5, color: '#00C853' },
      { threshold: 0.62, color: '#00C853' },
      { threshold: 0.74, color: '#FFD200' },
      { threshold: 0.84, color: '#FFD200' },
      { threshold: 0.92, color: '#D50000' },
      { threshold: 0.97, color: '#D50000' }
    ],
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.indicator)
  }),
  image: (display, { image }) => ({
    type: 'image',
    ...(image ? { image } : {}),
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.image)
  }),
  graph: (display) => ({
    type: 'graph',
    source: { binding: NEW_GRAPH_BINDING },
    background_color: '#1E293B',
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.graph)
  }),
  track_map: (display) => ({
    type: 'track_map',
    sector_mark_color: '#D1D5DB',
    pit_lane_color: '#3F4652',
    finish_line_color: '#FFFFFF',
    player_border_color: '#FFFFFF',
    placement: centeredPlacement(display, NEW_WIDGET_SIZE.track_map)
  }),
  table: (display, { font }) => {
    const family = font?.family
    const cell = (cellNumber: number, x_px: number, width_px: number, alignment: 'left' | 'center' | 'right'): TableColumn => ({
      cell: cellNumber, x_px, width_px, alignment, color: '#FFFFFF', ...(family ? { font: { family, size_px: 14 } } : {})
    })
    return {
      type: 'table',
      rows: Array.from({ length: 11 }, (_, index) => ({ binding: `session.standings.table_${index + 1}` })),
      columns: [cell(1, 0, 34, 'center'), { ...cell(2, 38, 44, 'center'), color: '#000000', class_fill: true }, cell(4, 88, 170, 'left'), cell(5, 262, 150, 'right')],
      row_height_px: 24,
      row_gap_px: 2,
      player_cell: 8,
      player_row_color: '#FFE04C',
      player_text_color: '#000000',
      class_cell: 3,
      class_1_color: '#E53935',
      class_2_color: '#1E88E5',
      class_3_color: '#43A047',
      class_4_color: '#FB8C00',
      placement: centeredPlacement(display, NEW_WIDGET_SIZE.table)
    }
  },
}


export function centeredPlacement(
  display: { width: number; height: number },
  preferred: { width: number; height: number }
): WidgetPlacement {
  const width = Math.min(preferred.width, display.width)
  const height = Math.min(preferred.height, display.height)
  return {
    x: Math.floor((display.width - width) / 2),
    y: Math.floor((display.height - height) / 2),
    width,
    height
  }
}
