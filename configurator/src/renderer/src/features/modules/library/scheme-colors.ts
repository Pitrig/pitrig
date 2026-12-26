import type {
  LedEffect,
  LedSpriteConfiguration,
  RgbColor
} from '@shared/configuration-schema'
import { homeOf, type ColorRole } from './color-roles'
import { SCHEME_IDS, type SchemeId } from './color-schemes'

export type Painted = LedEffect | LedSpriteConfiguration

const COLOR_KEY = /(^|_)color$/

export function eachColor<Value>(value: Value, change: (color: RgbColor) => RgbColor): Value {
  if (Array.isArray(value)) return value.map((entry) => eachColor(entry, change)) as Value
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      COLOR_KEY.test(key) && typeof entry === 'string'
        ? change(entry as RgbColor)
        : eachColor(entry, change)
    ])
  ) as Value
}

function homesIn(painted: readonly Painted[]): (readonly [SchemeId, ColorRole])[] {
  const homes: (readonly [SchemeId, ColorRole])[] = []
  eachColor(painted, (color) => {
    const home = homeOf(color)
    if (home) homes.push(home)
    return color
  })
  return homes
}

export function rolesIn(painted: readonly Painted[], scheme: SchemeId): ColorRole[] {
  return [...new Set(homesIn(painted).flatMap(([id, role]) => (id === scheme ? [role] : [])))]
}

export function schemesIn(painted: readonly Painted[]): SchemeId[] {
  const homes = homesIn(painted)
  const count = (scheme: SchemeId): number => homes.filter(([id]) => id === scheme).length
  return SCHEME_IDS.filter((id) => count(id) > 0).sort((one, two) => count(two) - count(one))
}
