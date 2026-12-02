import { surfacesOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'

export function isEmptyDashboard(configuration: DeviceConfiguration | undefined): boolean {
  return surfacesOf(configuration).every(
    (surface) => !Array.isArray(surface.widgets) || surface.widgets.length === 0
  )
}
