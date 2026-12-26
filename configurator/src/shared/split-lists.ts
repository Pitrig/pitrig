import {
  MAXIMUM_LED_EFFECTS,
  MORE_LED_EFFECTS,
  type ControlAction,
  type ControlBinding,
  type ControlsConfiguration,
  type HardwareDeviceConfiguration
} from './configuration-schema'

const FIRST_LAYERS = MAXIMUM_LED_EFFECTS - MORE_LED_EFFECTS
const LATER_ACTIONS: ReadonlySet<ControlAction> = new Set(['next_led_profile'])

interface ListHolder {
  hardware?: HardwareDeviceConfiguration[]
  dashboard?: { controls?: ControlsConfiguration }
}

type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isLater(binding: ControlBinding | null | undefined): boolean {
  return binding?.action !== undefined && LATER_ACTIONS.has(binding.action)
}

export function laterActionsLast(bindings: readonly ControlBinding[]): ControlBinding[] {
  return [...bindings.filter((binding) => !isLater(binding)), ...bindings.filter(isLater)]
}

function splitLayers(device: HardwareDeviceConfiguration): HardwareDeviceConfiguration {
  const { effects } = device
  if (!Array.isArray(effects) || effects.length <= FIRST_LAYERS) return device
  return {
    ...device,
    effects: effects.slice(0, FIRST_LAYERS),
    more_effects: effects.slice(FIRST_LAYERS)
  }
}

function splitBindings(controls: ControlsConfiguration): ControlsConfiguration {
  const { bindings } = controls
  if (!Array.isArray(bindings) || !bindings.some(isLater)) return controls
  return {
    ...controls,
    bindings: bindings.filter((binding) => !isLater(binding)),
    more_bindings: bindings.filter(isLater)
  }
}

export function withSplitLists<Holder extends ListHolder>(holder: Holder): Holder {
  const { hardware, dashboard } = holder
  const controls = dashboard?.controls
  return {
    ...holder,
    ...(Array.isArray(hardware) ? { hardware: hardware.map(splitLayers) } : {}),
    ...(controls ? { dashboard: { ...dashboard, controls: splitBindings(controls) } } : {})
  }
}

function join(holder: JsonObject, key: string, moreKey: string): void {
  const { [key]: first = [], [moreKey]: more } = holder
  if (!Array.isArray(first) || !Array.isArray(more)) return
  holder[key] = [...first, ...more]
  delete holder[moreKey]
}

export function joinLists(document: JsonObject): void {
  if (Array.isArray(document.hardware)) {
    for (const device of document.hardware) {
      if (isObject(device)) join(device, 'effects', 'more_effects')
    }
  }
  const controls = isObject(document.dashboard) ? document.dashboard.controls : undefined
  if (!isObject(controls)) return
  join(controls, 'bindings', 'more_bindings')
  if (Array.isArray(controls.bindings) && controls.bindings.some(isLater)) {
    controls.bindings = laterActionsLast(controls.bindings as ControlBinding[])
  }
}
