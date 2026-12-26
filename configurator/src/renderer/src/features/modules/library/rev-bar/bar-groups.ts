import type { HardwareDeviceConfiguration, LedEffect } from '@shared/configuration-schema'
import { lampsOfLayer, overlaps, unionOf } from '../../layers/layer-lamps'
import { joinedPieces, piecesOf, shareLamps, type JoinedPieces } from '../layer-pieces'
import type { LayerParts } from '../library-types'
import { isPanel } from '../place/lamp-target'
import { isGearFlash, LIMITER, LIT, numberOf, rankOf } from './bar-names'
import { showsGear } from './gear-layer'

function litLamps(
  { effects = [] }: HardwareDeviceConfiguration,
  bar: JoinedPieces
): ReadonlySet<number> {
  const lit = bar.filter(({ at }) => rankOf(effects[at] ?? {}) !== LIMITER)
  return unionOf((lit.length > 0 ? lit : bar).map(({ lamps }) => lamps))
}

function limitsAnother(
  device: HardwareDeviceConfiguration,
  bar: readonly number[],
  effect: LedEffect
): boolean {
  if (rankOf(effect) !== LIMITER) return false
  const pieces = bar.flatMap((at) => piecesOf(device, at))
  return !overlaps(litLamps(device, pieces), lampsOfLayer(device, effect))
}

export function barsOn(device: HardwareDeviceConfiguration): readonly (readonly number[])[] {
  const bars: number[][] = []
  const onPanel = isPanel(device)
  let before: { rank: number; number: number; group?: string } | undefined
  for (const [at, effect] of (device.effects ?? []).entries()) {
    const rank = rankOf(effect)
    if (rank === undefined) continue
    const number = numberOf(effect)
    const group = effect.group || undefined
    const follows =
      before !== undefined &&
      before.group === group &&
      (rank > before.rank || (rank === before.rank && (!onPanel || number > before.number)))
    const isApart = onPanel && limitsAnother(device, bars.at(-1) ?? [], effect)
    if (follows && !isApart) bars.at(-1)?.push(at)
    else bars.push([at])
    before = { rank, number, group }
  }
  return bars
}

export function holdsSeveralBars(device: HardwareDeviceConfiguration): boolean {
  const isLit = (at: number): boolean => rankOf(device.effects?.[at] ?? {}) === LIT
  return barsOn(device).filter((bar) => bar.some(isLit)).length > 1
}

export function barsUnder(
  device: HardwareDeviceConfiguration,
  { effects }: LayerParts,
  lamps: ReadonlySet<number>
): JoinedPieces {
  if (!effects.some((effect) => rankOf(effect) === LIT)) return []
  const bars = barsOn(device).map((bar) => bar.flatMap((at) => piecesOf(device, at)))
  const held = isPanel(device) ? bars : bars.flatMap((bar) => joinedPieces(bar, shareLamps))
  return held.filter((bar) => overlaps(litLamps(device, bar), lamps)).flat()
}

export function gearsUnder(
  device: HardwareDeviceConfiguration,
  { effects }: LayerParts,
  lamps: ReadonlySet<number>
): JoinedPieces {
  if (!effects.some(showsGear)) return []
  const under = (isSame: (effect: LedEffect) => boolean): JoinedPieces =>
    (device.effects ?? []).flatMap((effect, at) =>
      isSame(effect) && overlaps(lampsOfLayer(device, effect), lamps) ? piecesOf(device, at) : []
    )
  const gears = under(showsGear)
  return gears.length > 0 ? [...gears, ...under(isGearFlash)] : []
}
