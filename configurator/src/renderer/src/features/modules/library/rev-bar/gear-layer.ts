import type {
  HardwareDeviceConfiguration,
  LedEffect,
  LedFont
} from '@shared/configuration-schema'
import { areaOf } from '@shared/led-render'
import { GEAR } from '../demo-values'
import type { PanelSize } from '../library-types'

const FACES: readonly (readonly [small: LedFont, large: LedFont])[] = [
  ['regular_4x6', 'regular_6x8'],
  ['bold_4x6', 'bold_6x8']
]

export function showsGear({ type, source }: LedEffect): boolean {
  return type === 'text' && source?.binding === GEAR
}

function isInMiddle(
  device: HardwareDeviceConfiguration,
  effect: LedEffect,
  { width, height }: PanelSize
): boolean {
  const area = areaOf(device, effect)
  if (!area) return false
  const across = area.x + (area.width - width) / 2
  const down = area.y + (area.height - height) / 2
  return Math.abs(across) <= 1 && Math.abs(down) <= 1
}

export function middleGears(
  device: HardwareDeviceConfiguration,
  panel: PanelSize
): readonly number[] {
  return (device.effects ?? []).flatMap((effect, index) =>
    showsGear(effect) && isInMiddle(device, effect, panel) ? [index] : []
  )
}

export function smallerGear(gear: LedEffect): LedEffect {
  const face = FACES.find(([, large]) => large === gear.font)
  return face ? { ...gear, font: face[0] } : gear
}

export function largerGear(gear: LedEffect): LedEffect {
  const face = FACES.find(([small]) => small === gear.font)
  return face ? { ...gear, font: face[1] } : gear
}
