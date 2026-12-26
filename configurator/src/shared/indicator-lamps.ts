import { WIDGET_DEFAULTS, type IndicatorWidgetConfiguration } from './configuration-schema'

interface ArcSlice {
  start: number
  sweep: number
}

export function fittedRingRadius(
  plot: { width: number; height: number },
  thickness: number
): number {
  return Math.max(0, Math.min(plot.width, plot.height) / 2 - thickness / 2)
}

export function stripLampLength(count: number, gapPixels: number, span: number): number {
  return Math.floor((span - gapPixels * (count - 1)) / count)
}

export function arcSlices(
  count: number,
  centerDegrees: number,
  sectorDegrees: number,
  gapPixels: number,
  radius: number
): ArcSlice[] {
  if (count <= 0 || radius <= 0) return []
  const wantedGap = (gapPixels * 180) / (Math.PI * radius)
  const smallestGap = gapPixels > 0 ? 1 : 0
  const gap = Math.max(Math.round(wantedGap), smallestGap)
  const spent = gap * (count - 1)
  const exact = (sectorDegrees - spent) / count
  if (exact < 0.5) return []
  const shortest = Math.max(Math.floor(exact), 1)
  let best: { length: number; gap: number; total: number } | undefined
  for (let length = shortest; length <= shortest + 1; length += 1) {
    const total = length * count + spent
    if (total > 360) continue
    if (best !== undefined) {
      const error = Math.abs(sectorDegrees - total)
      const bestError = Math.abs(sectorDegrees - best.total)
      if (error > bestError || (error === bestError && total >= best.total)) continue
    }
    best = { length, gap, total }
  }
  if (best === undefined) return []
  const slices = best
  const start = centerDegrees - Math.trunc(slices.total / 2)
  return Array.from({ length: count }, (_, index) => ({
    start: start + index * (slices.length + slices.gap),
    sweep: slices.length
  }))
}

export function lampArea(widget: IndicatorWidgetConfiguration): { width: number; height: number } {
  const border = 2 * (widget.border?.width_px ?? 0)
  return {
    width: (widget.placement?.width ?? 0) - border - (widget.padding?.left ?? 0) - (widget.padding?.right ?? 0),
    height: (widget.placement?.height ?? 0) - border - (widget.padding?.top ?? 0) - (widget.padding?.bottom ?? 0)
  }
}

export function lampsFit(widget: IndicatorWidgetConfiguration, gapPixels: number): boolean {
  const defaults = WIDGET_DEFAULTS.indicator
  const count = widget.segments?.length ?? 0
  const area = lampArea(widget)
  if ((widget.shape ?? 'strip') !== 'arc') {
    const span = (widget.orientation ?? 'horizontal') === 'horizontal' ? area.width : area.height
    return stripLampLength(count, gapPixels, span) > 0
  }
  const radius = widget.radius_px || fittedRingRadius(area, widget.thickness_px ?? defaults.thickness_px)
  const center = widget.center_angle_deg ?? defaults.center_angle_deg
  return arcSlices(count, center, widget.sector_deg ?? defaults.sector_deg, gapPixels, radius).length > 0
}
