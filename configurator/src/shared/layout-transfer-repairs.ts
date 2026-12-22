import { WIDGET_DEFAULTS, type WidgetConfiguration } from './configuration-schema'
import { lampsFit } from './indicator-lamps'

const DEFAULT_ARC_THICKNESS_PX = 8

export function repairFrameInset(
  widget: WidgetConfiguration,
  clamped?: (field: string, from: number, to: number) => void
): void {
  const box = widget.placement
  const width = box?.width
  const height = box?.height
  if (typeof width !== 'number' || typeof height !== 'number') return
  const budget = Math.max(0, Math.floor((Math.min(width, height) - 1) / 2))
  const border = widget.border?.width_px ?? 0
  const inset = widget.background_inset_px ?? 0
  if (border + inset <= budget) return
  const nextBorder = Math.min(border, budget)
  const nextInset = Math.min(inset, budget - nextBorder)
  if (nextBorder !== border && widget.border) {
    widget.border.width_px = nextBorder
    clamped?.('border.width_px', border, nextBorder)
  }
  if (nextInset !== inset) {
    widget.background_inset_px = nextInset
    clamped?.('background_inset_px', inset, nextInset)
  }
}

export function repairArcThickness(
  widget: WidgetConfiguration,
  reduced?: (from: number, to: number) => void
): void {
  const ringed = widget.type === 'arc'
    || (widget.type === 'indicator' && (widget.shape ?? 'strip') === 'arc')
  if (!ringed) return
  const radius = widget.radius_px ?? 0
  const box = widget.placement
  const width = box?.width
  const height = box?.height
  if (radius === 0 && (typeof width !== 'number' || typeof height !== 'number')) return
  const limit = radius !== 0
    ? Math.max(1, 2 * radius)
    : Math.max(1, Math.floor(Math.min(width as number, height as number) / 2))
  const thickness = typeof widget.thickness_px === 'number'
    ? widget.thickness_px
    : DEFAULT_ARC_THICKNESS_PX
  if (thickness <= limit) return
  widget.thickness_px = limit
  reduced?.(thickness, limit)
}

export function repairLampGap(
  widget: WidgetConfiguration,
  clamped?: (field: string, from: number, to: number) => void
): boolean {
  if (widget.type !== 'indicator') return true
  const gap = widget.segment_gap_px ?? WIDGET_DEFAULTS.indicator.segment_gap_px
  let fitting = gap
  while (fitting > 0 && !lampsFit(widget, fitting)) fitting -= 1
  if (!lampsFit(widget, fitting)) return false
  if (fitting !== gap) {
    widget.segment_gap_px = fitting
    clamped?.('segment_gap_px', gap, fitting)
  }
  return true
}
