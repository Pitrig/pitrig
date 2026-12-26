import {
  MAXIMUM_LED_EFFECTS,
  MORE_LED_EFFECTS,
  type HardwareDeviceConfiguration
} from './configuration-schema'

const FIRST_LIST = MAXIMUM_LED_EFFECTS - MORE_LED_EFFECTS

interface DeviceHolder {
  hardware?: HardwareDeviceConfiguration[]
}

function splitLayers(device: HardwareDeviceConfiguration): HardwareDeviceConfiguration {
  const { effects } = device
  if (!Array.isArray(effects) || effects.length <= FIRST_LIST) return device
  return {
    ...device,
    effects: effects.slice(0, FIRST_LIST),
    more_effects: effects.slice(FIRST_LIST)
  }
}

export function withSplitLayers<Holder extends DeviceHolder>(holder: Holder): Holder {
  const { hardware } = holder
  return Array.isArray(hardware) ? { ...holder, hardware: hardware.map(splitLayers) } : holder
}

export function joinLayers(device: Record<string, unknown>): void {
  const { effects, more_effects: more } = device
  if (!Array.isArray(more)) return
  device.effects = [...(Array.isArray(effects) ? effects : []), ...more]
  delete device.more_effects
}
