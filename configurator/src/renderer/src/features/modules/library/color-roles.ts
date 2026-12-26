import type { RgbColor } from '@shared/configuration-schema'
import { parseColor } from '@shared/color-alpha'
import { FIXED_COLORS, SCHEME_IDS, SCHEMES, type Scheme, type SchemeId } from './color-schemes'
import { BLACK, mix } from './layer-parts'

export type ColorRole = keyof Scheme
type End = ColorRole | 'black'
type Ends = readonly [End, ColorRole]
type Channels = readonly [number, number, number]

interface Shade {
  from: End
  to: ColorRole
  level: number
}

const ROLES = Object.keys(SCHEMES.classic) as ColorRole[]
const EDGE_ROLES: readonly ColorRole[] = ['ink', 'flash']
const COMMON: readonly ColorRole[] = [
  'ink',
  ...ROLES.filter((role) => !EDGE_ROLES.includes(role)),
  'flash'
]
const FIXED: ReadonlySet<string> = new Set(Object.values(FIXED_COLORS))
const ONCE = 0.5
const TWICE = 1.1
const BRIGHTEST_FADE = 0.9

const HOMES: ReadonlyMap<string, readonly [SchemeId, ColorRole]> = new Map(
  SCHEME_IDS.flatMap((id) =>
    ROLES.map((role): [string, [SchemeId, ColorRole]] => [SCHEMES[id][role], [id, role]])
  )
)

function channelsOf(color: RgbColor): Channels {
  const { r, g, b } = parseColor(color) ?? { r: 0, g: 0, b: 0 }
  return [r, g, b]
}

function colorOf(role: End, scheme: Scheme): RgbColor {
  return role === 'black' ? BLACK : scheme[role]
}

function levelBetween(
  from: Channels,
  to: Channels,
  color: Channels,
  rounding: number
): number | undefined {
  let [low, high] = [0, 1]
  for (const channel of [0, 1, 2] as const) {
    const way = to[channel] - from[channel]
    const gone = color[channel] - from[channel]
    if (way === 0) {
      if (gone !== 0) return undefined
      continue
    }
    const ends = [(gone - rounding) / way, (gone + rounding) / way]
    low = Math.max(low, Math.min(...ends))
    high = Math.min(high, Math.max(...ends))
  }
  return low <= high ? (low + high) / 2 : undefined
}

function fadesOf(roles: readonly ColorRole[]): Ends[] {
  return roles.map((role) => ['black', role])
}

function mixesOf(roles: readonly ColorRole[], others: readonly ColorRole[]): Ends[] {
  return roles.flatMap((from) => others.map((to): Ends => [from, to]))
}

function shadeOf(
  color: RgbColor,
  scheme: Scheme,
  pairs: readonly Ends[],
  rounding = ONCE
): Shade | undefined {
  const channels = channelsOf(color)
  if (channels.every((channel) => channel === 0)) return undefined
  for (const [from, to] of pairs) {
    const [start, end] = [channelsOf(colorOf(from, scheme)), channelsOf(scheme[to])]
    const level = levelBetween(start, end, channels, rounding)
    if (level !== undefined) return { from, to, level }
  }
  return undefined
}

export function homeOf(color: RgbColor): readonly [SchemeId, ColorRole] | undefined {
  return HOMES.get(color.toUpperCase())
}

function moved(color: RgbColor, shade: Shade | undefined, to: SchemeId): RgbColor {
  if (!shade) return color
  return mix(colorOf(shade.from, SCHEMES[to]), SCHEMES[to][shade.to], shade.level)
}

export function movedColor(
  color: RgbColor,
  from: SchemeId,
  to: SchemeId,
  near: readonly ColorRole[]
): RgbColor {
  const home = homeOf(color)
  if (home) return SCHEMES[to][home[1]]
  if (FIXED.has(color)) return color
  const inside = [...fadesOf(near), ...mixesOf(near, near), ...mixesOf(near, ['ink'])]
  const outside = [
    ...mixesOf(near, COMMON),
    ...fadesOf(COMMON),
    ...mixesOf(COMMON, COMMON)
  ]
  const scheme = SCHEMES[from]
  const shade =
    shadeOf(color, scheme, inside) ??
    shadeOf(color, scheme, fadesOf(['ink'])) ??
    shadeOf(color, scheme, inside, TWICE) ??
    shadeOf(color, scheme, outside)
  return moved(color, shade, to)
}

export function movedFade(
  color: RgbColor,
  from: SchemeId,
  to: SchemeId,
  around: readonly ColorRole[]
): RgbColor | undefined {
  if (FIXED.has(color)) return color
  const shade = shadeOf(color, SCHEMES[from], [...fadesOf(around), ...fadesOf(COMMON)])
  if (!shade || shade.level > BRIGHTEST_FADE) return undefined
  return from === to ? color : moved(color, shade, to)
}
