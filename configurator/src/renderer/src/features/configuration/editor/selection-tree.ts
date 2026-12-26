import { childArraysOf, stackOrder, surfacesOf, widgetsOf } from '@shared/configuration-access'
import type { WidgetConfiguration } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'

import { ancestorsOf, findWidget } from './document'

export function outermostOf(
  configuration: DeviceConfiguration | undefined,
  ids: readonly string[],
  within: ReadonlySet<string> = new Set(ids)
): string[] {
  return ids.filter((id) => {
    const location = findWidget(configuration, id)
    return (
      location !== undefined &&
      !ancestorsOf(configuration, location).some(
        (ancestor) => ancestor.id !== undefined && within.has(ancestor.id)
      )
    )
  })
}

function paintOrder(widgets: readonly WidgetConfiguration[]): (string | undefined)[] {
  return stackOrder(widgets).flatMap(({ widget }) => [
    widget.id,
    ...childArraysOf(widget).flatMap(paintOrder)
  ])
}

export function copyOrderOf(
  configuration: DeviceConfiguration | undefined,
  ids: readonly string[]
): string[] {
  const order = surfacesOf(configuration).flatMap((surface) => paintOrder(widgetsOf(surface)))
  return outermostOf(configuration, ids).sort((one, two) => order.indexOf(one) - order.indexOf(two))
}
