import { allWidgetsOf, arrayOf, descendantsOf, layersOf, screensOf } from '@shared/configuration-access'
import type { WidgetConfiguration } from '@shared/configuration-schema'
import { PAGE_ACTIONS } from '@shared/control-actions'
import type { DeviceConfiguration } from '@shared/device'
import { tidyControls } from './controls'

type ReferenceKind = 'screen' | 'slot'

function redirected<Kind extends ReferenceKind, Entry extends { [key in Kind]?: string }>(
  entries: readonly Entry[] | undefined,
  kind: Kind,
  from: string,
  to: string | undefined
): Entry[] {
  return arrayOf(entries).flatMap((entry) => {
    if (entry[kind] !== from) return [entry]
    return to === undefined ? [] : [{ ...entry, [kind]: to }]
  })
}

export function redirectScreenActions(
  widgets: readonly WidgetConfiguration[],
  target: (screen: string | undefined) => string | undefined
): void {
  for (const widget of widgets) {
    if (widget.action?.type !== 'goto_screen') continue
    const screen = target(widget.action.screen)
    if (screen === undefined) delete widget.action
    else widget.action = { ...widget.action, screen }
  }
}

function redirectLayerScreens(
  configuration: DeviceConfiguration,
  from: string,
  to: string | undefined
): void {
  const first = screensOf(configuration)[0]?.id
  for (const layer of layersOf(configuration)) {
    if (!arrayOf(layer.screens).some((entry) => entry.screen === from)) continue
    const entries = redirected(layer.screens, 'screen', from, to)
    layer.screens = entries.length > 0 || first === undefined ? entries : [{ screen: first }]
  }
}

export function redirectReferences(
  configuration: DeviceConfiguration,
  kind: ReferenceKind,
  from: string,
  to?: string
): void {
  if (kind === 'screen') {
    const pointing = allWidgetsOf(configuration).filter((widget) => widget.action?.screen === from)
    redirectScreenActions(pointing, () => to)
    redirectLayerScreens(configuration, from, to)
  }
  const controls = configuration.dashboard?.controls
  if (!controls) return
  controls.bindings = redirected(controls.bindings, kind, from, to)
  if (kind === 'screen') {
    controls.rules = redirected(controls.rules, kind, from, to)
    if (controls.home_screen === from) controls.home_screen = to
  } else if (controls.switch?.slot === from) {
    controls.switch = { slot: to }
  }
  tidyControls(configuration)
}

export function forgetSlotsIn(
  configuration: DeviceConfiguration,
  widgets: readonly WidgetConfiguration[]
): void {
  for (const widget of widgets.flatMap(descendantsOf)) {
    if (widget.type === 'slot' && widget.id) redirectReferences(configuration, 'slot', widget.id)
  }
}

export function forgetSlotPage(configuration: DeviceConfiguration, slot: string, page: number): void {
  const controls = configuration.dashboard?.controls
  if (!controls) return
  const removed = page + 1
  controls.bindings = arrayOf(controls.bindings).flatMap((binding) => {
    const shown = binding.page ?? 1
    if (binding.slot !== slot || !binding.action || !PAGE_ACTIONS.has(binding.action)) return [binding]
    if (shown === removed) return []
    return shown > removed ? [{ ...binding, page: shown - 1 }] : [binding]
  })
  tidyControls(configuration)
}
