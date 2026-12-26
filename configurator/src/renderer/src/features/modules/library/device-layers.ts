import {
  MAXIMUM_LED_EFFECTS,
  MAXIMUM_LED_PARTS,
  MAXIMUM_LED_SPRITES,
  type HardwareDeviceConfiguration,
  type LedEffect
} from '@shared/configuration-schema'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { overlaps } from '../layers/layer-lamps'
import { devicesOf, growDevice } from '../modules-document'
import { FLAG_BINDINGS } from './flag-signs'
import {
  joinedPieces,
  piecesOf,
  shareLamps,
  type CutLayers,
  type JoinedPieces,
  type LayerPiece
} from './layer-pieces'
import { isLibraryPicture } from './library-pictures'
import type { LayerParts } from './library-types'
import { mergedPictures } from './merge-pictures'
import { areCutFromOne } from './place/doubled-picture'

export type LayerRefusal = 'layers' | 'pictures' | 'size'

export interface LayerChange extends Partial<CutLayers> {
  added: LayerParts
  inPlace?: boolean
}

export interface LayerResult {
  refusal?: LayerRefusal
  first: number
}

const SECTOR_FLAGS = 'session.flag.sector_'
const FLAG_FIELDS: ReadonlySet<string> = new Set(Object.values(FLAG_BINDINGS))

function pictureNames(effects: readonly LedEffect[]): Set<string> {
  return new Set(effects.flatMap(({ sprite }) => (sprite ? [sprite] : [])))
}

function changed(
  device: HardwareDeviceConfiguration,
  { added, removed = [], replaced, inPlace = false }: LayerChange
): Required<LayerParts> & { first: number } {
  const effects = (device.effects ?? []).map((effect, index) => replaced?.get(index) ?? effect)
  const kept = effects.filter((_, index) => !removed.includes(index))
  const left = pictureNames(effects.filter((_, index) => removed.includes(index)))
  for (const name of pictureNames(kept)) left.delete(name)
  const pictures = (device.sprites ?? []).filter(
    (sprite) => !left.has(sprite.id) || !isLibraryPicture(sprite, device)
  )
  const { effects: fresh, sprites } = mergedPictures(pictures, added)
  const first = inPlace && removed.length > 0 ? Math.min(...removed) : kept.length
  return {
    first,
    effects: [...kept.slice(0, first), ...fresh, ...kept.slice(first)],
    sprites: [...pictures, ...sprites]
  }
}

function refusalOf({ effects, sprites }: Required<LayerParts>): LayerRefusal | undefined {
  if (effects.length > MAXIMUM_LED_EFFECTS) return 'layers'
  if (effects.some(({ parts = [] }) => parts.length > MAXIMUM_LED_PARTS)) return 'size'
  return sprites.length > MAXIMUM_LED_SPRITES ? 'pictures' : undefined
}

export function refusedChange(
  device: HardwareDeviceConfiguration,
  change: LayerChange
): LayerRefusal | undefined {
  return refusalOf(changed(device, change))
}

export function changeLayers(output: number, change: LayerChange): LayerResult {
  const device = devicesOf(useDraftStore.getState().draft)[output]
  if (!device) return { refusal: 'size', first: -1 }
  const next = changed(device, change)
  const refusal = refusalOf(next)
  if (refusal) return { refusal, first: -1 }
  const grown = growDevice(output, (entry) => {
    entry.effects = next.effects
    if (next.sprites.length > 0) entry.sprites = next.sprites
    else delete entry.sprites
  })
  return grown ? { first: next.first } : { refusal: 'size', first: -1 }
}

function showsWhenOn({ gate, source, conditions = [] }: LedEffect): boolean {
  const [first] = conditions
  const isOn = first?.op === 'equal' && first.value === 1 && conditions.length === 1
  return gate === 'conditions' && isOn && !source?.binding
}

export function flagOf(effect: LedEffect): string | undefined {
  const binding = effect.condition_source?.binding
  if (binding === undefined || !showsWhenOn(effect)) return undefined
  if (binding.startsWith(SECTOR_FLAGS)) return SECTOR_FLAGS
  return FLAG_FIELDS.has(binding) ? binding : undefined
}

export function flagsUnder(
  device: HardwareDeviceConfiguration,
  { effects }: LayerParts,
  lamps: ReadonlySet<number>
): JoinedPieces {
  const flags = new Set(effects.flatMap((effect) => flagOf(effect) ?? []))
  const held = device.effects ?? []
  const areOne = (one: LayerPiece, two: LayerPiece): boolean =>
    shareLamps(one, two) || areCutFromOne(held[one.at]?.sprite, held[two.at]?.sprite)
  const isUnder = (sign: JoinedPieces): boolean =>
    sign.some((piece) => overlaps(piece.lamps, lamps))
  return [...flags].flatMap((flag) => {
    const same = held.flatMap((effect, at) => (flagOf(effect) === flag ? piecesOf(device, at) : []))
    return joinedPieces(same, areOne).filter(isUnder).flat()
  })
}
