import type {
  HardwareDeviceConfiguration,
  LedEffect,
  LedSpriteConfiguration,
  RgbColor
} from '@shared/configuration-schema'
import { inkAt, paletteOf, pixelsOf, spriteGeometry } from '@shared/led-sprite'
import { movedColor, movedFade } from './color-roles'
import { SCHEME_IDS, type SchemeId } from './color-schemes'
import { flagOf } from './device-layers'
import { seenFromGroup } from './group-view'
import { barInScheme } from './rev-bar/bar-scheme'
import { eachColor, rolesIn, schemesIn, type Painted } from './scheme-colors'

const FADED_LAYER =
  /^(Battery|Centre|DRS available|Own car|Pit box|Ready|Tank|Track|Wet|Rev track|Revs [2-4]|.+ (base|tail|track))( \d+)?$/

interface Owned {
  effects: readonly LedEffect[]
  sprites: readonly LedSpriteConfiguration[]
  shared: readonly LedSpriteConfiguration[]
}

function ownedBy({ effects = [], sprites = [] }: HardwareDeviceConfiguration): Owned {
  const plain = effects.filter((effect) => !flagOf(effect))
  const inFlags = new Set(effects.flatMap((effect) => (flagOf(effect) ? [effect.sprite] : [])))
  const inPlain = new Set(plain.map(({ sprite }) => sprite))
  return {
    effects: plain,
    sprites: sprites.filter(({ id }) => !inFlags.has(id)),
    shared: sprites.filter(({ id }) => inFlags.has(id) && inPlain.has(id))
  }
}

function paintedIn(device: HardwareDeviceConfiguration): Painted[] {
  const { effects, sprites, shared } = ownedBy(device)
  return [...effects, ...sprites, ...shared]
}

function flagInks(
  sprite: LedSpriteConfiguration,
  effects: readonly LedEffect[]
): ReadonlySet<number> {
  const { width, height, frames } = spriteGeometry(sprite)
  const lamps = width * height
  const pixels = pixelsOf(sprite)
  const inks = new Set<number>()
  for (const effect of effects) {
    if (!flagOf(effect) || effect.sprite !== sprite.id) continue
    const moves = effect.sprite_loop || effect.sprite_scaled
    const first = moves ? 0 : (effect.sprite_frame ?? 0) * lamps
    const last = moves ? frames * lamps : first + lamps
    for (let at = first; at < last; ++at) inks.add(inkAt(pixels, at))
  }
  return inks
}

function repainted<Entry extends Painted>(entry: Entry, to: SchemeId): Entry {
  const [from] = schemesIn([entry])
  if (from === undefined || from === to) return entry
  const roles = rolesIn([entry], from)
  return eachColor(entry, (color) => movedColor(color, from, to, roles))
}

function nearestSchemes({ effects = [], sprites = [] }: HardwareDeviceConfiguration): SchemeId[][] {
  const schemes = effects.map(
    (effect) => schemesIn([effect, ...sprites.filter(({ id }) => id === effect.sprite)])[0]
  )
  return effects.map((_, at) => {
    const near = schemes.flatMap((_scheme, far) => [schemes[at + far], schemes[at - far]])
    return [...new Set([...near.flatMap((scheme) => scheme ?? []), ...SCHEME_IDS])]
  })
}

export function schemeOf(device: HardwareDeviceConfiguration): SchemeId | undefined {
  return schemesIn(paintedIn(device))[0]
}

export function recolour(device: HardwareDeviceConfiguration, to: SchemeId): void {
  const { effects, sprites, shared } = ownedBy(device)
  const groups = new Set((device.effects ?? []).map(({ group }) => group || undefined))
  const bars = [...groups].map((group) => barInScheme(seenFromGroup(device, group), to))
  const painted = paintedIn(device)
  const nearest = nearestSchemes(device)
  const faded = (color: RgbColor, at: number): RgbColor => {
    const tried = nearest[at]?.map((from) => movedFade(color, from, to, rolesIn(painted, from)))
    return tried?.find((next) => next !== undefined) ?? color
  }
  const partly = (sprite: LedSpriteConfiguration): LedSpriteConfiguration => {
    const kept = flagInks(sprite, device.effects ?? [])
    const after = paletteOf(repainted(sprite, to))
    const palette = paletteOf(sprite).map((entry, ink) =>
      kept.has(ink) ? entry : (after[ink] ?? entry)
    )
    return { ...sprite, palette }
  }
  if (device.effects) {
    device.effects = device.effects.map((effect, at) => {
      if (!effects.includes(effect)) return effect
      return schemesIn([effect]).length === 0 && FADED_LAYER.test(effect.id ?? '')
        ? eachColor(effect, (color) => faded(color, at))
        : repainted(effect, to)
    })
  }
  if (device.sprites) {
    device.sprites = device.sprites.map((sprite) => {
      if (shared.includes(sprite)) return partly(sprite)
      return sprites.includes(sprite) ? repainted(sprite, to) : sprite
    })
  }
  for (const paintBar of bars) paintBar(device)
}
