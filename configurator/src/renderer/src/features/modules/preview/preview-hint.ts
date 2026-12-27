import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { paintedOf } from '../layers/layer-lamps'
import { layerName } from '../layers/layer-name'

export function hoverText(
  device: HardwareDeviceConfiguration,
  coverage: readonly ReadonlySet<number>[],
  order: readonly number[],
  lamp: number
): string {
  const effects = device.effects ?? []
  const painted = paintedOf(device, coverage)
  const covering = effects.flatMap((effect, index) =>
    painted[index]?.has(lamp) ? [layerName(effect, index)] : []
  )
  if (covering.length === 0) return t('modules.ledPreview.lampNumberNoLayer', { number: lamp + 1 })
  const top = [...order].reverse().find((index) => painted[index]?.has(lamp))
  const names = [...new Set(covering)].join(', ')
  return top === undefined
    ? t('modules.ledPreview.lampNumberLayers', { number: lamp + 1, names })
    : t('modules.ledPreview.lampNumberLayersOnTop', {
        number: lamp + 1,
        names,
        top: layerName(effects[top] ?? {}, top)
      })
}

export function pickingHint(
  device: HardwareDeviceConfiguration,
  editing: boolean,
  effect: number
): string {
  if (!editing || !(device.effects ?? [])[effect]) return t('modules.ledPreview.clickALampToPick')
  return device.type === 'rgb_strip'
    ? t('modules.ledPreview.clickOrDragLamps')
    : t('modules.ledPreview.clickOrDragPixels')
}

export function shownText(device: HardwareDeviceConfiguration, effect: number): string {
  const layer = (device.effects ?? [])[effect]
  return t('modules.ledPreview.colourFromName', { name: layer ? layerName(layer, effect) : '' })
}
