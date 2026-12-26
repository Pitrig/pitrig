import {
  MAXIMUM_LED_PARTS,
  type HardwareDeviceConfiguration,
  type LedEffect
} from '@shared/configuration-schema'
import { lampsOfLayer, unionOf } from '../../layers/layer-lamps'
import type { Scheme } from '../color-schemes'
import type { LibraryItem, PanelItem, StripItem } from '../library-item'
import { BASIC_PANEL, type LampFlow, type LayerParts } from '../library-types'
import { PANEL_ITEMS, SMALL_PANEL_ITEMS } from '../panel/panel-items'
import type { LampSize } from '../play/lamp-player'
import { STRIP_ITEMS } from '../strip/strip-items'
import { placeOn, rowsOf, type LampTarget } from './lamp-target'
import { isField, isSmall, placedOnPanel } from './panel-place'
import { placedOnStrip } from './strip-place'

export type AnyItem = Omit<LibraryItem<unknown>, 'build'>

export interface FittedItem {
  item: AnyItem
  parts: LayerParts
  card: LayerParts
  size: LampSize
}

const MOST_SHOWN = 24
const BASIC_CARD: LampSize = { ...BASIC_PANEL, strip: false }

function standsOn({ effects }: LayerParts, lamps: number): boolean {
  return (
    effects.length > 0 &&
    effects.every(({ parts = [] }) =>
      parts.every(({ from = 0, count = 1 }) => from >= 0 && count > 0 && from + count <= lamps)
    )
  )
}

function mostParts({ effects }: LayerParts): number {
  return Math.max(...effects.map(({ parts = [] }) => parts.length))
}

function lightsLamps({ effects }: LayerParts): boolean {
  return effects.length > 0 && effects.every(({ panel_mask: mask }) => !mask || /[^0]/.test(mask))
}

function onPanel(item: PanelItem, scheme: Scheme, target: LampTarget): FittedItem | undefined {
  const basic = item.build(scheme, BASIC_PANEL)
  const place = placeOn(target, item.anySize || isField(basic))
  if (!place) return undefined
  if (place.id !== 'whole' || place.scale === 2) {
    const parts = placedOnPanel(basic, target.size, place)
    return { item, parts, card: basic, size: BASIC_CARD }
  }
  const parts = item.build(scheme, target.size)
  if (!lightsLamps(parts)) return undefined
  return { item, parts, card: parts, size: { ...target.size, strip: false } }
}

function onStrip(
  item: StripItem,
  scheme: Scheme,
  { strip, lamps, inOnePiece }: LampTarget,
  flow: LampFlow
): FittedItem | undefined {
  const build = (count: number): LayerParts => item.build(scheme, count, flow)
  const rows = rowsOf(strip)
  if (rows.some((count) => !standsOn(build(count), count))) return undefined
  const parts = placedOnStrip(build, strip, lamps)
  if (!standsOn(parts, lamps)) return undefined
  if (mostParts(parts) > (inOnePiece ? 0 : MAXIMUM_LED_PARTS)) return undefined
  const shown = Math.min(rows[0] ?? 1, MOST_SHOWN)
  return { item, parts, card: build(shown), size: { width: shown, height: 1, strip: true } }
}

export function placedAlone(effect: LedEffect, target: LampTarget): LayerParts {
  const parts: LayerParts = { effects: [effect] }
  if (target.kind === 'strip') return placedOnStrip(() => parts, target.strip, target.lamps)
  const place = placeOn(target, true)
  return !place || place.id === 'whole' ? parts : placedOnPanel(parts, target.size, place)
}

export function lampsOfPlace(
  device: HardwareDeviceConfiguration,
  target: LampTarget
): ReadonlySet<number> {
  return unionOf(placedAlone({}, target).effects.map((effect) => lampsOfLayer(device, effect)))
}

export function fittedItems(
  target: LampTarget,
  scheme: Scheme,
  flow: LampFlow
): readonly FittedItem[] {
  if (target.kind === 'strip') {
    return STRIP_ITEMS.flatMap((item) => onStrip(item, scheme, target, flow) ?? [])
  }
  const items = isSmall(target.size) ? SMALL_PANEL_ITEMS : PANEL_ITEMS
  return items.flatMap((item) => onPanel(item, scheme, target) ?? [])
}
