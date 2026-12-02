import { allWidgetsOf, layersOf, screensOf } from '../../shared/configuration-access'
import { WIDGET_TYPES } from '../../shared/configuration-schema'
import type { DeviceConfiguration } from '../../shared/device'

function band(value: number): string {
  if (value === 0) return '0'
  const limit = [10, 25, 50, 100, 150, 250, 500].find((edge) => value <= edge)
  return limit === undefined ? 'over-500' : `up-to-${limit}`
}

function lamps(configuration: DeviceConfiguration): number {
  return (configuration.hardware ?? []).reduce(
    (total, device) =>
      total +
      (device.type === 'rgb_matrix'
        ? (device.width ?? 0) * (device.height ?? 0)
        : (device.count ?? 0)),
    0
  )
}

export function dashboardSetup(configuration: DeviceConfiguration): string[] {
  const { dashboard } = configuration
  const widgets = allWidgetsOf(configuration)
  const used = new Set<string>(widgets.map((widget) => widget.type))
  return [
    `screens:${screensOf(configuration).length}`,
    `layers:${layersOf(configuration).length}`,
    `widgets:${band(widgets.length)}`,
    `smoothing:${dashboard?.smoothing ?? 'off'}`,
    `transition:${dashboard?.transition ?? 'slide'}`,
    `bindings:${band(dashboard?.controls?.bindings?.length ?? 0)}`,
    `rules:${band(dashboard?.controls?.rules?.length ?? 0)}`,
    ...WIDGET_TYPES.map((type) => `uses.${type}:${used.has(type) ? 'yes' : 'no'}`)
  ]
}

export function modulesSetup(configuration: DeviceConfiguration): string[] {
  const hardware = configuration.hardware ?? []
  return [
    `strips:${hardware.filter((device) => device.type === 'rgb_strip').length}`,
    `matrices:${hardware.filter((device) => device.type === 'rgb_matrix').length}`,
    `lamps:${band(lamps(configuration))}`,
    `buttons:${band(configuration.inputs?.buttons?.length ?? 0)}`
  ]
}

export function protocolSetup(configuration: DeviceConfiguration): string[] {
  return [`transport:${configuration.telemetry_transport?.id ?? 'board_default'}`]
}
