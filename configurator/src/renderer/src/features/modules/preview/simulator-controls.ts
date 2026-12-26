import type {
  HardwareDeviceConfiguration,
  LedCondition,
  LedEffect,
  LedGroup,
  OwnField
} from '@shared/configuration-schema'
import { deviceFloat } from '@shared/contract-number'
import type { ComposeInput, ShownValue } from '@shared/led-compose'
import { LED_EFFECT_READS_VALUE } from '@shared/led-render'
import { gateRules, groupOf } from '@shared/led-rules'
import { ownFieldOf } from '@shared/own-fields'
import { fieldOfName } from '@shared/telemetry-fields'
import { telemetryDescription, telemetryTitle } from '@shared/telemetry-text'
import { labelCodes } from '@shared/value-labels'
import { layerName } from '../layers/layer-name'
import { shownLabel } from './preview-values'
import { COMBINED_FIELDS } from '../combined-fields'
import { GAME_RUNNING } from '../no-game'

const GEARS: readonly string[] = ['R', 'N', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export const GEAR_BINDING = 'transmission.gear_number'
const SWEEP_MS = 4000
const SHOWN_NAMES = 2
const EVENT_RANGE: readonly number[] = [0, 10]

type SimulatorKind = 'toggle' | 'slider' | 'gear'

export interface SimulatorControl {
  binding: string
  kind: SimulatorKind
  label: string
  title: string
  minimum: number
  maximum: number
  step: number
  initial: number
  unit: string
}

interface Usage {
  names: string[]
  ranges: number[]
  thresholds: number[]
  moves: boolean
}

function usagesOf(
  effects: readonly LedEffect[],
  groups: readonly LedGroup[] | undefined
): Map<string, Usage> {
  const usages = new Map<string, Usage>()
  const note = (binding: string | undefined, name: string): Usage | undefined => {
    if (!binding) return undefined
    const usage = usages.get(binding) ?? { names: [], ranges: [], thresholds: [], moves: false }
    if (!usage.names.includes(name)) usage.names.push(name)
    usages.set(binding, usage)
    return usage
  }
  const watch = (rules: readonly LedCondition[], name: string): void => {
    for (const { binding, event = 'none', value = 0 } of rules) {
      const usage = note(binding, name)
      if (usage && event !== 'none') usage.moves = true
      else usage?.thresholds.push(value)
    }
  }
  for (const [index, effect] of effects.entries()) {
    const name = layerName(effect, index)
    if (LED_EFFECT_READS_VALUE.has(effect.type ?? 'solid')) {
      note(effect.source?.binding, name)?.ranges.push(effect.minimum ?? 0, effect.maximum ?? 1)
    }
    const colored = (effect.color_rules ?? []).map(({ op, value }) => ({
      binding: effect.condition_source?.binding,
      op,
      value
    }))
    watch([...gateRules(effect), ...colored], name)
    const group = groupOf(groups, effect)
    watch(group?.conditions ?? [], group?.id ?? '')
  }
  return usages
}

function niceStep(span: number): number {
  const raw = span / 200
  const power = 10 ** Math.floor(Math.log10(raw || 1))
  return [1, 2, 5, 10].map((factor) => factor * power).find((step) => step >= raw) ?? power
}

function labelOf(names: readonly string[]): string {
  const shown = names.slice(0, SHOWN_NAMES).join(', ')
  return names.length > SHOWN_NAMES ? `${shown} +${names.length - SHOWN_NAMES}` : shown
}

function controlOf(
  binding: string,
  usage: Usage,
  fields: readonly OwnField[] | undefined
): SimulatorControl | undefined {
  const entry = fieldOfName(binding)
  if (!entry) return undefined
  const { name = binding, expression = telemetryDescription(entry) } = ownFieldOf(fields, binding) ?? {}
  const base = {
    binding,
    label: labelOf(usage.names),
    title: `${name} — ${expression}`,
    unit: entry.unit
  }
  if (binding === GEAR_BINDING) {
    return { ...base, kind: 'gear', minimum: 0, maximum: GEARS.length - 1, step: 1, initial: 3 }
  }
  if (binding === GAME_RUNNING) {
    const label = telemetryTitle(entry)
    return { ...base, label, kind: 'toggle', minimum: 0, maximum: 1, step: 1, initial: 1 }
  }
  if (entry.type === 'boolean') {
    return { ...base, kind: 'toggle', minimum: 0, maximum: 1, step: 1, initial: 0 }
  }
  if (entry.type === 'text') return undefined
  const marks = [...usage.ranges, ...usage.thresholds]
  if (entry.unit === 'percent') marks.push(0, 100)
  if (usage.moves) marks.push(...EVENT_RANGE)
  let minimum = Math.min(0, ...marks)
  let maximum = Math.max(...marks)
  if (usage.ranges.length === 0) maximum += Math.max(1, (maximum - minimum) * 0.1)
  if (maximum <= minimum) maximum = minimum + 1
  const integral = entry.type === 'uint32' || entry.type === 'int32'
  if (integral) {
    minimum = Math.floor(minimum)
    maximum = Math.ceil(maximum)
  }
  const codes = labelCodes(binding)
  if (codes.length > 0) {
    minimum = Math.min(...codes)
    maximum = Math.max(...codes)
  }
  const share = usage.ranges.length > 0 ? 0.75 : usage.moves ? 0.5 : 0
  const initial = minimum + (maximum - minimum) * share
  return {
    ...base,
    kind: 'slider',
    minimum,
    maximum,
    step: integral ? 1 : niceStep(maximum - minimum),
    initial: integral ? Math.round(initial) : initial
  }
}

export function simulatorControls(
  device: HardwareDeviceConfiguration,
  groups?: readonly LedGroup[],
  fields?: readonly OwnField[]
): SimulatorControl[] {
  const usages = usagesOf(device.effects ?? [], groups)
  for (const [combined, parts] of Object.entries(COMBINED_FIELDS)) {
    if (parts.some((binding) => usages.has(binding))) usages.delete(combined)
  }
  return [...usages.entries()].flatMap(([binding, usage]) => {
    const control = controlOf(binding, usage, fields)
    return control ? [control] : []
  })
}

function sweepValue(control: SimulatorControl, nowMs: number): number {
  const phase = (nowMs % SWEEP_MS) / SWEEP_MS
  return control.minimum + (control.maximum - control.minimum) * (1 - Math.abs(2 * phase - 1))
}

export function simulatedValue(
  control: SimulatorControl,
  values: Readonly<Record<string, number>>,
  sweeping: string | null,
  nowMs: number
): number {
  if (sweeping === control.binding) return sweepValue(control, nowMs)
  return values[control.binding] ?? control.initial
}

export function simulatedValues(
  controls: readonly SimulatorControl[],
  values: Readonly<Record<string, number>>,
  sweeping: string | null,
  nowMs: number
): Map<string, number> {
  const shown = new Map(
    controls.map((control) => [control.binding, simulatedValue(control, values, sweeping, nowMs)])
  )
  for (const [combined, parts] of Object.entries(COMBINED_FIELDS)) {
    const held = parts.flatMap((binding) => shown.get(binding) ?? [])
    if (held.length > 0) shown.set(combined, Math.max(...held))
  }
  return shown
}

function gearIndex(value: number): number {
  return Math.max(0, Math.min(GEARS.length - 1, Math.round(value)))
}

function gearCode(value: number): number {
  return gearIndex(value) - 1
}

export function gearText(value: number): string {
  return String(gearCode(value))
}

export function gearName(value: number): string {
  return GEARS[gearIndex(value)] ?? ''
}

export function simulatedInput(
  device: HardwareDeviceConfiguration,
  controls: readonly SimulatorControl[],
  values: Readonly<Record<string, number>>,
  sweeping: string | null,
  nowMs: number
): Pick<ComposeInput, 'read' | 'shown'> {
  const held = simulatedValues(controls, values, sweeping, nowMs)
  const valueOf = (binding = ''): number | undefined => {
    const value = held.get(binding)
    if (value === undefined) return undefined
    if (binding === GEAR_BINDING) return gearCode(value)
    return Number.isInteger(value) ? value : deviceFloat(value)
  }
  const shown = (device.effects ?? []).map((effect): ShownValue => {
    const binding = effect.source?.binding
    const value = LED_EFFECT_READS_VALUE.has(effect.type ?? 'solid') ? valueOf(binding) : undefined
    if (value === undefined) return {}
    return { value, valueText: shownLabel(binding, { available: true, type: 'int32', number: value }) }
  })
  return {
    shown,
    read: (binding) => {
      const value = valueOf(binding)
      return { present: value !== undefined, value }
    }
  }
}
