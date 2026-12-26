import type {
  HardwareDeviceConfiguration,
  LedSpriteConfiguration
} from '@shared/configuration-schema'
import { drawnOf } from '../../modules-document'
import { SCHEMES } from '../color-schemes'
import { samePicture } from '../merge-pictures'
import { isPanel } from '../place/lamp-target'
import { barsOn } from './bar-groups'
import { barLayers } from './bar-layers'
import { barSchemeOf } from './bar-scheme'
import { savedBar } from './saved-bar'

type Pictures = readonly LedSpriteConfiguration[]

const drawnOnDevice = new WeakMap<HardwareDeviceConfiguration, Pictures>()

function drawnAgain(device: HardwareDeviceConfiguration, layers: readonly number[]): Pictures {
  const alone = { ...device, effects: layers.flatMap((at) => device.effects?.[at] ?? []) }
  const scheme = SCHEMES[barSchemeOf(alone) ?? 'classic']
  const panel = drawnOf(device)
  const saved = savedBar(alone, panel, scheme)
  return saved ? (barLayers(saved.bar, scheme, panel).sprites ?? []) : []
}

export function isBarPicture(
  sprite: LedSpriteConfiguration,
  device: HardwareDeviceConfiguration
): boolean {
  if (!isPanel(device)) return false
  const drawn =
    drawnOnDevice.get(device) ?? barsOn(device).flatMap((bar) => drawnAgain(device, bar))
  drawnOnDevice.set(device, drawn)
  return drawn.some((picture) => samePicture(picture, sprite))
}
