import type { LedEffect, RgbColor } from '@shared/configuration-schema'
import type { Scheme } from '../color-schemes'
import { SHIFT_PERCENT, SHIFT_PROGRESS } from '../demo-values'
import {
  COVER,
  FLOWS,
  gauge,
  line,
  mix,
  reads,
  run,
  solid,
  stepsOfColors,
  when
} from '../layer-parts'
import type { LampFlow } from '../library-types'
import { pictureWidth, wholeRow } from '../strip-moves'
import type { Wheel } from '../panel/panel-parts'

const REST = 40

export type ColorsOf = (count: number) => RgbColor[]

export function reach(lamps: number, flow: LampFlow): number {
  return flow === 'one' ? lamps : Math.ceil(lamps / 2)
}

export function fullAt(count: number): number {
  return Number((100 - REST / count).toFixed(1))
}

export function zoneColors({ go, warn, stop }: Scheme): ColorsOf {
  return (count) =>
    Array.from({ length: count }, (_, index) => {
      const place = (index + 0.5) / count
      return place < 0.5 ? go : place < 0.8 ? warn : stop
    })
}

export function blendedColors(...stops: readonly RgbColor[]): ColorsOf {
  return (count) =>
    Array.from({ length: count }, (_, index) => {
      const place = (count === 1 ? 0 : index / (count - 1)) * (stops.length - 1)
      const low = Math.min(Math.floor(place), stops.length - 2)
      return mix(stops[low] ?? '#000000', stops[low + 1] ?? '#000000', place - low)
    })
}

export function revSteps(
  lamps: number,
  flow: LampFlow,
  colorsOf: ColorsOf,
  more: LedEffect = {}
): LedEffect {
  const colors = colorsOf(pictureWidth(reach(lamps, flow)))
  return {
    type: 'steps',
    id: 'Revs',
    ...wholeRow(lamps),
    ...reads(SHIFT_PROGRESS, 0, fullAt(colors.length)),
    steps: stepsOfColors(colors),
    ...FLOWS[flow],
    ...more
  }
}

export function atLimit(): LedEffect {
  return when(SHIFT_PERCENT, 'at_or_above', 100)
}

export function limiter(lamps: number, color: RgbColor): LedEffect {
  return solid('Limiter', color, { blink_ms: 150 }, COVER, wholeRow(lamps), atLimit())
}

export function halfOf(lamps: number): number {
  return Math.floor(lamps / 2)
}

export function leftHalf(lamps: number, reversed = false): LedEffect {
  return line(run(0, halfOf(lamps), reversed))
}

export function rightHalf(lamps: number, reversed = false): LedEffect {
  return line(run(lamps - halfOf(lamps), halfOf(lamps), reversed))
}

export function fromCentre(
  lamps: number,
  id: string,
  binding: string,
  range: number,
  plus: RgbColor,
  minus: RgbColor
): LedEffect[] {
  const below = when(binding, 'below', 0)
  const left = leftHalf(lamps)
  return [
    gauge(
      `${id} plus`,
      plus,
      rightHalf(lamps),
      reads(binding, 0, range),
      when(binding, 'above', 0)
    ),
    solid(`${id} minus`, minus, left, below),
    gauge(`${id} cut`, '#000000', left, reads(binding, -range, 0), below)
  ]
}

interface Dot {
  id: string
  binding: string
  range: readonly [low: number, high: number]
  color: RgbColor
  base: RgbColor
  tail: number
  flow?: LampFlow
}

export function movingDot(
  lamps: number,
  { id, binding, range, color, base, tail, flow = 'one' }: Dot
): LedEffect[] {
  const [low, high] = range
  const behind = ((high - low) / reach(lamps, flow)) * tail
  const where = wholeRow(lamps)
  return [
    solid(`${id} base`, base, where),
    gauge(id, color, where, reads(binding, low, high), FLOWS[flow]),
    gauge(`${id} tail`, base, where, reads(binding, low + behind, high + behind), FLOWS[flow])
  ]
}

export const WHEEL_ORDER: readonly Wheel[] = [
  'front_left',
  'rear_left',
  'rear_right',
  'front_right'
]

export function eachWheelZone(
  lamps: number,
  make: (wheel: Wheel, zone: LedEffect) => LedEffect
): LedEffect[] {
  const size = Math.max(1, Math.floor((lamps - 3) / 4))
  const gap = (lamps - size * 4) / 3
  return WHEEL_ORDER.map((wheel, index) =>
    make(wheel, line(run(Math.round(index * (size + gap)), size)))
  )
}
