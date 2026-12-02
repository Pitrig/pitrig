import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'

export function deviceName(
  devices: readonly HardwareDeviceConfiguration[],
  index: number
): string {
  const device = devices[index]
  if (!device) return ''
  if (device.id) return device.id
  const position = devices.slice(0, index).filter((entry) => entry.type === device.type).length + 1
  return t(
    device.type === 'rgb_matrix' ? 'modules.deviceCard.matrixNumber' : 'modules.deviceCard.stripNumber',
    { number: position }
  )
}
