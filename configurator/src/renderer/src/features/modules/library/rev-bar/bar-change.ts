import type { HardwareDeviceConfiguration, LedEffect } from '@shared/configuration-schema'
import { lampsOfLayer } from '../../layers/layer-lamps'
import type { Scheme } from '../color-schemes'
import type { LayerChange } from '../device-layers'
import type { PanelSize } from '../library-types'
import { barsOn, gearsUnder } from './bar-groups'
import { barWithGear, hasRoomForGear } from './bar-items'
import { barLayers } from './bar-layers'
import { largerGear, middleGears, showsGear, smallerGear } from './gear-layer'
import type { RevBar } from './rev-bar'
import type { SavedBar } from './saved-bar'

function gearBeside(
  gear: LedEffect,
  bar: RevBar,
  panel: PanelSize,
  before: RevBar | undefined
): LedEffect {
  if (!hasRoomForGear(bar, panel)) return smallerGear(gear)
  const wasCrowded = before?.gear === true && !hasRoomForGear(before, panel)
  return wasCrowded ? largerGear(gear) : gear
}

export function barChange(
  device: HardwareDeviceConfiguration,
  bar: RevBar,
  scheme: Scheme,
  panel: PanelSize,
  saved: SavedBar | undefined
): LayerChange {
  const effects = device.effects ?? []
  const removed = barsOn(device).flat()
  const gears = middleGears(device, panel)
  if (bar.gear && gears.length > 0) {
    const replaced = new Map(
      gears.map((at) => [at, gearBeside(effects[at] ?? {}, bar, panel, saved?.bar)] as const)
    )
    return { added: barLayers(bar, scheme, panel), removed, replaced, inPlace: true }
  }
  const added = barWithGear(bar, scheme, panel)
  const others = gearsUnder(device, added, lampsOfLayer(device, {})).map(({ at }) => at)
  const dropped = saved?.bar.gear ? gears : others
  return { added, removed: [...new Set([...removed, ...dropped])], inPlace: true }
}

export function losesGear(
  { effects = [] }: HardwareDeviceConfiguration,
  { added, removed = [] }: LayerChange
): boolean {
  if (added.effects.some(showsGear)) return false
  return removed.some((at) => showsGear(effects[at] ?? {}))
}
