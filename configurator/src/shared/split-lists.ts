import {
  FIRST_LED_EFFECTS,
  FIRST_LED_SPRITES,
  FIRST_MODULES_PAYLOAD,
  type ControlAction,
  type ControlBinding,
  type ControlsConfiguration,
  type HardwareDeviceConfiguration
} from './configuration-schema'

const LATER_ACTIONS: ReadonlySet<ControlAction> = new Set(['next_led_profile'])
const FIRST_SECTIONS = ['board', 'hardware', 'inputs', 'labels', 'fields'] as const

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

function isFirstOutput(device: HardwareDeviceConfiguration | null): boolean {
  const { effects, sprites } = device ?? {}
  return (effects?.length ?? 0) <= FIRST_LED_EFFECTS && (sprites?.length ?? 0) <= FIRST_LED_SPRITES
}

function fitsFirstReaders(form: object): boolean {
  const sections = form as JsonObject
  const known = Object.fromEntries(FIRST_SECTIONS.map((key) => [key, sections[key]]))
  return new TextEncoder().encode(JSON.stringify(known)).length <= FIRST_MODULES_PAYLOAD
}

function splitHardware<Holder extends ListHolder>(holder: Holder, forms: readonly object[]): Holder {
  const { hardware, ...rest } = holder
  if (!Array.isArray(hardware)) return holder
  if (hardware.every(isFirstOutput) && forms.every(fitsFirstReaders)) return holder
  return { ...rest, more_hardware: hardware } as unknown as Holder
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

export function withSplitLists<Holder extends ListHolder>(
  holder: Holder,
  forms: readonly object[] = [holder]
): Holder {
  const split = splitHardware(holder, forms)
  const controls = holder.dashboard?.controls
  if (!controls) return split
  return { ...split, dashboard: { ...holder.dashboard, controls: splitBindings(controls) } }
}

function join(holder: JsonObject, key: string, moreKey: string): void {
  const { [key]: first = [], [moreKey]: more } = holder
  if (!Array.isArray(first) || !Array.isArray(more)) return
  holder[key] = [...first, ...more]
  delete holder[moreKey]
}

export function joinLists(document: JsonObject): void {
  join(document, 'hardware', 'more_hardware')
  const controls = isObject(document.dashboard) ? document.dashboard.controls : undefined
  if (!isObject(controls)) return
  join(controls, 'bindings', 'more_bindings')
  if (Array.isArray(controls.bindings) && controls.bindings.some(isLater)) {
    controls.bindings = laterActionsLast(controls.bindings as ControlBinding[])
  }
}
