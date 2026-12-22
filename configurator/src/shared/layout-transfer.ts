import { boardKeyCount, boardKeyOf } from './board-keys'
import { arrayOf, childArraysOf, widgetsOf } from './configuration-access'
import { type ApplicationConfiguration, type WidgetConfiguration, type WidgetPlacement, type WidgetType } from './configuration-schema'
import { BOARD_PROFILES, type PitrigBoardId } from './device'
import { scaleAxis, scaleWidgetFields } from './layout-transfer-fields'
import { repairArcThickness, repairFrameInset, repairLampGap } from './layout-transfer-repairs'
import { t } from './ui-text'

interface DisplaySize {
  width: number
  height: number
}

interface Point {
  x: number
  y: number
}

export type LayoutFit = 'contain' | 'stretch'

interface LayoutTransferTarget {
  board: PitrigBoardId
  display?: DisplaySize
  fit?: LayoutFit
}

export interface Scale {
  x: number
  y: number
  min: number
}

type LayoutTransferNoteKind =
  | 'image_resize_required'
  | 'field_clamped'
  | 'arc_thickness_reduced'
  | 'lamps_do_not_fit'
  | 'widget_off_display'
  | 'dashboard_dropped'
  | 'led_pin_moved'
  | 'led_pin_cleared'
  | 'board_key_cleared'

export interface LayoutTransferNote {
  kind: LayoutTransferNoteKind
  screenIndex: number
  widgetId?: string
  widgetType?: WidgetType
  field?: string
  from?: number
  to?: number
  imageId?: string
  size?: DisplaySize
}

export interface LayoutTransferResult {
  configuration: ApplicationConfiguration
  fit: LayoutFit
  scale: Scale
  offset: Point
  from: DisplaySize
  to: DisplaySize
  notes: LayoutTransferNote[]
  blocking: boolean
}

const MAXIMUM_NOTES = 200
const NO_SHIFT: Point = { x: 0, y: 0 }
const NO_DISPLAY: DisplaySize = { width: 0, height: 0 }

function blockedBy(notes: readonly LayoutTransferNote[]): boolean {
  return notes.some((note) => note.kind === 'led_pin_cleared')
}

function carryOutputs(
  configuration: ApplicationConfiguration,
  board: PitrigBoardId,
  note: (entry: LayoutTransferNote) => void
): void {
  const offered = BOARD_PROFILES[board]?.led.pins ?? []
  const taken = new Set(
    (configuration.hardware ?? [])
      .map((output) => output.pin ?? -1)
      .filter((pin) => offered.includes(pin))
  )
  for (const [index, output] of (configuration.hardware ?? []).entries()) {
    const pin = output.pin ?? -1
    if (offered.includes(pin)) continue
    const free = offered.find((candidate) => !taken.has(candidate))
    const name = output.id || t('dashboard.transfer.outputNumber', { number: index + 1 })
    if (free === undefined) {
      delete output.pin
      note({ kind: 'led_pin_cleared', screenIndex: 0, widgetId: name, from: pin })
      continue
    }
    output.pin = free
    taken.add(free)
    note({ kind: 'led_pin_moved', screenIndex: 0, widgetId: name, from: pin, to: free })
  }
}

function carryKeys(
  configuration: ApplicationConfiguration,
  board: PitrigBoardId,
  note: (entry: LayoutTransferNote) => void
): void {
  const count = boardKeyCount(board)
  for (const button of configuration.inputs?.buttons ?? []) {
    const sources = arrayOf(button.sources)
    const kept = sources.filter((source) => (boardKeyOf(source.id) ?? 0) <= count)
    if (kept.length === sources.length) continue
    for (const source of sources) {
      const key = boardKeyOf(source.id) ?? 0
      if (key > count) note({ kind: 'board_key_cleared', screenIndex: 0, from: key })
    }
    if (kept.length > 0) button.sources = kept
    else delete button.sources
  }
}

interface Carrying {
  scale: Scale
  to: DisplaySize
  note: (entry: LayoutTransferNote) => void
}

function fitDisplay(
  from: DisplaySize,
  to: DisplaySize,
  fit: LayoutFit
): { scale: Scale; offset: Point } {
  const x = to.width / from.width
  const y = to.height / from.height
  const min = Math.min(x, y)
  if (fit === 'stretch') return { scale: { x, y, min }, offset: NO_SHIFT }
  return {
    scale: { x: min, y: min, min },
    offset: {
      x: Math.floor((to.width - Math.round(from.width * min)) / 2),
      y: Math.floor((to.height - Math.round(from.height * min)) / 2)
    }
  }
}

function carryWidgets(
  widgets: readonly WidgetConfiguration[],
  screenIndex: number,
  carrying: Carrying,
  shift: Point,
  origin: Point = { x: 0, y: 0 }
): void {
  const { scale, to, note } = carrying
  for (const widget of widgets) {
    const before = placementSize(widget.placement)
    scalePlacement(widget.placement, scale, shift)

    const box = widget.placement
    const absolute = { x: origin.x + (box?.x ?? 0), y: origin.y + (box?.y ?? 0) }
    const label = { screenIndex, widgetId: widget.id, widgetType: widget.type }
    const clamped = (field: string, from: number, to: number): void => {
      note({ kind: 'field_clamped', ...label, field, from, to })
    }

    if (box && isOffDisplay(absolute, box, to)) {
      note({ kind: 'widget_off_display', ...label })
    }

    scaleWidgetFields(widget, scale, (field, from, to) => clamped(field.path, from, to))
    repairArcThickness(widget, (from, to) => {
      note({ kind: 'arc_thickness_reduced', ...label, field: 'thickness_px', from, to })
    })
    repairFrameInset(widget, clamped)
    if (!repairLampGap(widget, clamped)) note({ kind: 'lamps_do_not_fit', ...label })
    noteImageResize(widget, before, label, note)

    for (const children of childArraysOf(widget)) {
      carryWidgets(children, screenIndex, carrying, NO_SHIFT, absolute)
    }
  }
}

function carryDashboard(
  configuration: ApplicationConfiguration,
  carrying: Carrying,
  offset: Point
): void {
  const { scale } = carrying
  const screens = configuration.dashboard?.screens ?? []
  for (const [screenIndex, screen] of screens.entries()) {
    if (screen) carryWidgets(widgetsOf(screen), screenIndex, carrying, offset)
  }
  for (const [layerIndex, layer] of (configuration.dashboard?.shared_layers ?? []).entries()) {
    for (const entry of layer.screens ?? []) {
      if (entry.x !== undefined) entry.x = Math.round(entry.x * scale.x)
      if (entry.y !== undefined) entry.y = Math.round(entry.y * scale.y)
    }
    carryWidgets(widgetsOf(layer), screens.length + layerIndex, carrying, offset)
  }
}

export function transferConfiguration(
  configuration: ApplicationConfiguration,
  target: LayoutTransferTarget
): LayoutTransferResult {
  const next = JSON.parse(JSON.stringify(configuration)) as ApplicationConfiguration
  const to = target.display ?? BOARD_PROFILES[target.board].display
  const from = BOARD_PROFILES[configuration.board]?.display ?? to
  next.board = target.board

  const fit = target.fit ?? 'contain'
  const notes: LayoutTransferNote[] = []
  const note = (entry: LayoutTransferNote): void => {
    if (notes.length < MAXIMUM_NOTES) notes.push(entry)
  }
  carryOutputs(next, target.board, note)
  carryKeys(next, target.board, note)
  if (to === undefined && next.dashboard !== undefined) {
    delete next.dashboard
    note({ kind: 'dashboard_dropped', screenIndex: 0 })
  }

  let fitted = { scale: { x: 1, y: 1, min: 1 }, offset: NO_SHIFT }
  if (from && to && (from.width !== to.width || from.height !== to.height)) {
    fitted = fitDisplay(from, to, fit)
    carryDashboard(next, { scale: fitted.scale, to, note }, fitted.offset)
  }
  return {
    configuration: next,
    fit,
    ...fitted,
    from: from ?? NO_DISPLAY,
    to: to ?? NO_DISPLAY,
    notes,
    blocking: blockedBy(notes)
  }
}

export function scaleWidgetPixels(widget: WidgetConfiguration, scale: Scale): void {
  scaleWidgetFields(widget, scale)
  repairArcThickness(widget)
  repairFrameInset(widget)
  repairLampGap(widget)
  for (const children of childArraysOf(widget)) {
    for (const child of children) {
      scalePlacement(child.placement, scale, NO_SHIFT)
      scaleWidgetPixels(child, scale)
    }
  }
}

function isOffDisplay(
  absolute: Point,
  box: WidgetPlacement,
  display: DisplaySize
): boolean {
  const width = box.width ?? 0
  const height = box.height ?? 0
  return (
    absolute.x + width <= 0 ||
    absolute.y + height <= 0 ||
    absolute.x >= display.width ||
    absolute.y >= display.height
  )
}

function scalePlacement(
  placement: WidgetPlacement | undefined,
  scale: Scale,
  shift: Point
): void {
  if (!placement) return
  scaleAxis(placement, 'x', 'width', scale.x, shift.x)
  scaleAxis(placement, 'y', 'height', scale.y, shift.y)
}

function noteImageResize(
  widget: WidgetConfiguration,
  before: DisplaySize | undefined,
  label: { screenIndex: number; widgetId?: string; widgetType: WidgetType },
  note: (entry: LayoutTransferNote) => void
): void {
  if (widget.type !== 'image' || !widget.image) return
  const after = placementSize(widget.placement)
  if (!before || !after) return
  if (before.width === after.width && before.height === after.height) return
  note({ kind: 'image_resize_required', ...label, imageId: widget.image, size: after })
}

function placementSize(placement: WidgetPlacement | undefined): DisplaySize | undefined {
  const width = placement?.width
  const height = placement?.height
  if (typeof width !== 'number' || typeof height !== 'number') return undefined
  return { width, height }
}
