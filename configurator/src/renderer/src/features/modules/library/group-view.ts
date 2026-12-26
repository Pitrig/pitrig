import type { HardwareDeviceConfiguration, LedEffect } from '@shared/configuration-schema'
import type { GroupChoice } from '../layers/group-names'

function isIn({ group }: LedEffect, wanted: GroupChoice): boolean {
  return (group || undefined) === wanted
}

export function layersOfGroup(
  { effects = [] }: HardwareDeviceConfiguration,
  group: GroupChoice
): readonly number[] {
  return effects.flatMap((effect, at) => (isIn(effect, group) ? [at] : []))
}

export function seenFromGroup(
  device: HardwareDeviceConfiguration,
  group: GroupChoice
): HardwareDeviceConfiguration {
  const effects = device.effects ?? []
  if (effects.every((effect) => isIn(effect, group))) return device
  return { ...device, effects: effects.map((effect) => (isIn(effect, group) ? effect : {})) }
}
