import {
  MAXIMUM_LED_PARTS,
  type LedEffect,
  type LedPart
} from '@shared/configuration-schema'
import { coversWhole } from '@shared/led-parts'
import { without } from '../layer-parts'
import type { LayerParts } from '../library-types'
import { mergedPictures } from '../merge-pictures'

export interface StripPlace {
  runs: readonly LedPart[]
  together: boolean
}

interface Row {
  lamps: number
  runs: readonly LedPart[]
}

function lengthOf(run: LedPart): number {
  return Math.max(1, run.count ?? 1)
}

export function lampsIn(runs: readonly LedPart[]): number {
  return runs.reduce((total, run) => total + lengthOf(run), 0)
}

function piecesOf(part: LedPart, runs: readonly LedPart[]): LedPart[] {
  const first = part.from ?? 0
  const last = first + lengthOf(part) - 1
  let start = 0
  const pieces = runs.flatMap((run): LedPart[] => {
    const count = lengthOf(run)
    const [from, to] = [Math.max(first, start) - start, Math.min(last, start + count - 1) - start]
    start += count
    if (from > to) return []
    const base = run.from ?? 0
    const piece: LedPart = {
      from: run.reversed ? base + count - 1 - to : base + from,
      count: to - from + 1
    }
    const reversed = Boolean(run.reversed) !== Boolean(part.reversed)
    return [reversed && to > from ? { ...piece, reversed: true } : piece]
  })
  return part.reversed ? pieces.reverse() : pieces
}

function withParts(
  effect: LedEffect,
  parts: LedPart[],
  lamps: number,
  each: boolean
): LedEffect {
  const placeless = without(effect, 'parts', 'layout')
  if (coversWhole(parts, lamps)) return placeless
  return { ...placeless, parts, ...(each && parts.length > 1 ? { layout: 'each' } : {}) }
}

function looksTheSameEverywhere({ type, animation }: LedEffect): boolean {
  return type === 'solid' || (type === 'animation' && animation === 'pulse')
}

function placedLayer(effect: LedEffect, { runs, lamps }: Row): LedEffect[] {
  const parts = effect.parts ?? [{ from: 0, count: lampsIn(runs) }]
  const pieces = parts.map((part) => piecesOf(part, runs))
  const each = effect.layout === 'each'
  const cut = pieces.some((list) => list.length > 1)
  if (each && cut && !looksTheSameEverywhere(effect)) {
    return pieces.map((list) => withParts(effect, list, lamps, false))
  }
  return [withParts(effect, pieces.flat(), lamps, each)]
}

function withinPartLimit(effect: LedEffect): LedEffect[] {
  const { parts = [], layout } = effect
  const apart = layout === 'each' || looksTheSameEverywhere(effect)
  if (parts.length <= MAXIMUM_LED_PARTS || !apart) return [effect]
  const count = Math.ceil(parts.length / MAXIMUM_LED_PARTS)
  return Array.from({ length: count }, (_, index) => ({
    ...effect,
    parts: parts.slice(index * MAXIMUM_LED_PARTS, (index + 1) * MAXIMUM_LED_PARTS)
  }))
}

function placedRow({ effects, sprites = [] }: LayerParts, row: Row): LayerParts {
  const placed = effects.flatMap((effect) => placedLayer(effect, row))
  return { effects: placed.flatMap(withinPartLimit), sprites }
}

function sameButPlace(one: LedEffect, two: LedEffect): boolean {
  const placeless = (effect: LedEffect): string =>
    JSON.stringify(without(effect, 'parts', 'layout'))
  return placeless(one) === placeless(two)
}

function canShare({ parts = [], layout }: LedEffect): boolean {
  return parts.length === 1 || layout === 'each'
}

function sharedLayer(copies: readonly LedEffect[]): LedEffect | undefined {
  const first = copies[0]
  if (!first || !copies.every((copy) => sameButPlace(copy, first) && canShare(copy))) {
    return undefined
  }
  const parts = copies.flatMap((copy) => copy.parts ?? [])
  return parts.length <= MAXIMUM_LED_PARTS ? { ...first, parts, layout: 'each' } : undefined
}

export function placedOnStrip(
  build: (lamps: number) => LayerParts,
  { runs, together }: StripPlace,
  lamps: number
): LayerParts {
  if (together || runs.length < 2) return placedRow(build(lampsIn(runs)), { runs, lamps })
  const pictures: Required<LayerParts>['sprites'] = []
  const rows = runs.map((run) => {
    const placed = placedRow(build(lengthOf(run)), { runs: [run], lamps })
    const { effects, sprites } = mergedPictures(pictures, placed)
    pictures.push(...sprites)
    return effects
  })
  const longest = Math.max(...rows.map((row) => row.length))
  const even = rows.every((row) => row.length === longest)
  const effects = Array.from({ length: longest }, (_, index) => {
    const copies = rows.flatMap((row) => row[index] ?? [])
    const shared = even ? sharedLayer(copies) : undefined
    return shared ? [shared] : copies
  })
  return { effects: effects.flat(), sprites: pictures }
}
