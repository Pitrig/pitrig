import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { drawnOf } from '../../modules-document'
import { SCHEMES, type SchemeId } from '../color-schemes'
import { isPanel } from '../place/lamp-target'
import { schemesIn } from '../scheme-colors'
import { barLayers } from './bar-layers'
import { barLayersOf, savedBar } from './saved-bar'

type Lamps = Pick<HardwareDeviceConfiguration, 'effects' | 'sprites'>

export function barSchemeOf(device: HardwareDeviceConfiguration): SchemeId | undefined {
  const layers = barLayersOf(device).flatMap((at) => device.effects?.[at] ?? [])
  const names = new Set(layers.map(({ sprite }) => sprite))
  const pictures = (device.sprites ?? []).filter(({ id }) => names.has(id))
  return schemesIn([...layers, ...pictures])[0]
}

export function barInScheme(
  before: HardwareDeviceConfiguration,
  to: SchemeId
): (device: Lamps) => void {
  const from = isPanel(before) ? barSchemeOf(before) : undefined
  const panel = drawnOf(before)
  const saved = from && from !== to ? savedBar(before, panel, SCHEMES[from]) : undefined
  if (!saved?.exact) return () => undefined
  const fresh = barLayers(saved.bar, SCHEMES[to], panel)
  return (device) => {
    const effects = [...(device.effects ?? [])]
    const palettes = new Map(
      saved.layers.flatMap((at, index) => {
        const drawn = fresh.sprites?.find(({ id }) => id === fresh.effects[index]?.sprite)
        const id = effects[at]?.sprite
        return id && drawn ? [[id, drawn.palette] as const] : []
      })
    )
    saved.layers.forEach((at, index) => {
      const { id, sprite, group } = effects[at] ?? {}
      effects[at] = {
        ...fresh.effects[index],
        id,
        ...(sprite ? { sprite } : {}),
        ...(group ? { group } : {})
      }
    })
    device.effects = effects
    device.sprites = device.sprites?.map((sprite) => {
      const palette = palettes.get(sprite.id)
      return palette ? { ...sprite, palette } : sprite
    })
  }
}
