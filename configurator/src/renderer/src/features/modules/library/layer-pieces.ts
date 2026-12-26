import type { HardwareDeviceConfiguration, LedEffect, LedPart } from '@shared/configuration-schema'
import { lampsOfLayer, overlaps } from '../layers/layer-lamps'
import { without } from './layer-parts'

export interface LayerPiece {
  at: number
  lamps: ReadonlySet<number>
  part?: LedPart
}

export type JoinedPieces = readonly LayerPiece[]

export interface CutLayers {
  removed: readonly number[]
  replaced: ReadonlyMap<number, LedEffect>
}

export function piecesOf(device: HardwareDeviceConfiguration, at: number): JoinedPieces {
  const effect = device.effects?.[at] ?? {}
  const { layout, parts = [] } = effect
  if (device.type !== 'rgb_strip' || layout !== 'each' || parts.length === 0) {
    return [{ at, lamps: lampsOfLayer(device, effect) }]
  }
  return parts.map((part) => ({ at, part, lamps: lampsOfLayer(device, { parts: [part] }) }))
}

export function shareLamps(one: LayerPiece, two: LayerPiece): boolean {
  return overlaps(one.lamps, two.lamps)
}

export function joinedPieces(
  pieces: JoinedPieces,
  areOne: (one: LayerPiece, two: LayerPiece) => boolean
): readonly JoinedPieces[] {
  return pieces.reduce<readonly JoinedPieces[]>((groups, piece) => {
    const near = groups.filter((group) => group.some((held) => areOne(held, piece)))
    return [...groups.filter((group) => !near.includes(group)), [...near.flat(), piece]]
  }, [])
}

function leftOf(effect: LedEffect, gone: JoinedPieces): LedEffect | undefined {
  const cut = new Set(gone.map(({ part }) => part))
  const parts = (effect.parts ?? []).filter((part) => !cut.has(part))
  if (cut.has(undefined) || parts.length === 0) return undefined
  return parts.length > 1 ? { ...effect, parts } : { ...without(effect, 'layout'), parts }
}

export function withoutPieces(
  { effects = [] }: HardwareDeviceConfiguration,
  gone: JoinedPieces
): CutLayers {
  const removed: number[] = []
  const replaced = new Map<number, LedEffect>()
  for (const at of new Set(gone.map((piece) => piece.at))) {
    const left = leftOf(effects[at] ?? {}, gone.filter((piece) => piece.at === at))
    if (left) replaced.set(at, left)
    else removed.push(at)
  }
  return { removed, replaced }
}
