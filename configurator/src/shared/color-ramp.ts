import type { ColorStop, RgbColor } from './configuration-schema'
import { formatColor, parseColor } from './color-alpha'
import { deviceFloat } from './contract-number'

export function rampColor(
  stops: readonly ColorStop[] | undefined,
  value: number | undefined
): RgbColor | undefined {
  if (!stops || stops.length < 2 || value === undefined || !Number.isFinite(value)) {
    return undefined
  }
  const anchors = stops.map((stop) => ({ at: deviceFloat(stop.at ?? 0), color: stop.color }))
  const first = anchors[0]!
  const last = anchors[anchors.length - 1]!
  if (value <= first.at) return first.color
  if (value >= last.at) return last.color
  for (let index = 1; index < anchors.length; ++index) {
    const upper = anchors[index]!
    if (value > upper.at) continue
    const lower = anchors[index - 1]!
    const width = upper.at - lower.at
    if (!(width > 0)) return lower.color
    return blendColor(lower.color, upper.color, (value - lower.at) / width)
  }
  return last.color
}

export function fillRampColor(
  from: RgbColor,
  via: RgbColor | undefined,
  to: RgbColor,
  fraction: number
): RgbColor {
  const clamped = Math.min(Math.max(fraction, 0), 1)
  if (via === undefined) return blendColor(from, to, clamped) ?? from
  const mixed = clamped <= 0.5
    ? blendColor(from, via, clamped * 2)
    : blendColor(via, to, (clamped - 0.5) * 2)
  return mixed ?? from
}

export function blendColor(
  from: RgbColor | undefined,
  to: RgbColor | undefined,
  ratio: number
): RgbColor | undefined {
  const start = parseColor(from)
  const end = parseColor(to)
  if (!start || !end) return from ?? to
  const mix = (low: number, high: number): number => low + (high - low) * ratio
  return formatColor({
    r: mix(start.r, end.r),
    g: mix(start.g, end.g),
    b: mix(start.b, end.b),
    a: mix(start.a, end.a)
  }).toLowerCase() as RgbColor
}
