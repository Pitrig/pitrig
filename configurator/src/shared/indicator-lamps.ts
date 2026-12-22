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
