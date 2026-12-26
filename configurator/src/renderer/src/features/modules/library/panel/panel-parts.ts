import type { LedEffect, LedFont, RgbColor } from '@shared/configuration-schema'
import { GEAR, SHIFT_PROGRESS } from '../demo-values'
import { FIXED_COLORS, type Scheme } from '../color-schemes'
import { ICON_ART, relettered, type IconName } from '../icon-art'
import { COVER, fade, looped, repaints, solid } from '../layer-parts'
import type { LayerParts, PanelSize } from '../library-types'
import { maskOf, picture, type Inks } from '../picture-parts'

export const LARGE_DIGIT: LedFont = 'regular_6x8'
export const SMALL_DIGIT: LedFont = 'regular_4x6'
const SIDE = 8
const TWINS = 'abcdefghij'

type Span = readonly [first: number, last: number]

export function area(holds: (x: number, y: number) => boolean): LedEffect {
  return maskOf(SIDE, SIDE, holds)
}

export function box(left: number, top: number, right: number, bottom: number): LedEffect {
  return area((x, y) => x >= left && x <= right && y >= top && y <= bottom)
}

export function largestFace({ width, height }: PanelSize): LedFont | undefined {
  if (width >= 6 && height >= 8) return LARGE_DIGIT
  return width >= 4 && height >= 6 ? SMALL_DIGIT : undefined
}

export function gearDigit(color: RgbColor, font: LedFont, more: LedEffect = {}): LedEffect {
  return { type: 'text', id: 'Gear', font, color, source: { binding: GEAR }, ...more }
}

export function smallGear(scheme: Scheme): LedEffect {
  return gearDigit(scheme.ink, SMALL_DIGIT)
}

export function limitColors({ stop, warn }: Scheme): LedEffect {
  return repaints(SHIFT_PROGRESS, ['at_or_above', 100, stop], ['at_or_above', 60, warn])
}

export function shades(color: RgbColor): Inks {
  return { X: color, x: fade(color, 0.5), '-': fade(color, 0.2) }
}

interface BreathingIcon {
  id: string
  icon: IconName
  inks: Inks
  speedMs: number
  low: number
}

export function breathingIcon(
  { id, icon, inks, speedMs, low }: BreathingIcon,
  watch: LedEffect
): LayerParts {
  const rows = ICON_ART[icon]
  const sprite = id.toLowerCase().replaceAll(' ', '-')
  const letters = Object.keys(inks)
  const twins = Object.fromEntries(letters.map((letter, at) => [letter, TWINS[at] ?? letter]))
  const dimmed = letters.map((letter): [string, RgbColor] => [
    twins[letter] ?? letter,
    fade(inks[letter] ?? '#000000', low)
  ])
  return {
    effects: [looped(sprite, speedMs, { id, ...COVER, ...watch })],
    sprites: [
      picture(sprite, [rows, relettered(rows, twins)], { ...inks, ...Object.fromEntries(dimmed) })
    ]
  }
}

export const WHEELS = ['front_left', 'front_right', 'rear_left', 'rear_right'] as const
export type Wheel = (typeof WHEELS)[number]

const WHEEL_CORNERS: Readonly<Record<Wheel, readonly [x: number, y: number]>> = {
  front_left: [0, 0],
  front_right: [5, 0],
  rear_left: [0, 5],
  rear_right: [5, 5]
}

export function eachWheel<Made>(make: (wheel: Wheel, x: number, y: number) => Made): Made[] {
  return WHEELS.map((wheel) => make(wheel, ...WHEEL_CORNERS[wheel]))
}

export function wheelBox(x: number, y: number): LedEffect {
  return box(x, y, x + 2, y + 2)
}

export function carBody(): LedEffect {
  return solid('Car body', FIXED_COLORS.body, box(3, 1, 4, 6))
}

export const SECTOR_COLUMNS: readonly Span[] = [
  [0, 1],
  [3, 4],
  [6, 7]
]
