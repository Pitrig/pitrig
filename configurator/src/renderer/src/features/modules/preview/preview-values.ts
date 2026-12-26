import type { LedColorRule, LedEffect, ValueTransform } from '@shared/configuration-schema'
import { deviceFloat } from '@shared/contract-number'
import type { ShownValue } from '@shared/led-compose'
import type { Reading } from '@shared/led-gates'
import { conditionValue, type TelemetryValue } from '@shared/telemetry-value'
import { transformedBody } from '@shared/value-format'
import { labelText } from '@shared/value-labels'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { readLiveValue, telemetryIsLive } from '@/features/telemetry/live-telemetry'
import { t } from '@shared/ui-text'

export interface PlayedDrive extends ShownValue {
  watched?: number
  present?: boolean
}

const WHOLE_NUMBER: ValueTransform = { type: 'number' }

const GEAR_BINDING = 'transmission.gear_number'
const GEAR_CODES = 11
const GEAR_STEP_MS = 700
const RULE_STEP_MS = 1500
const NUDGE = 0.001

export function shownLabel(
  binding: string | undefined,
  value: TelemetryValue
): string | undefined {
  return labelText(useDraftStore.getState().draft?.labels, binding, value)
}

function gearText(effect: LedEffect, elapsedMs: number): string | undefined {
  const binding = effect.source?.binding
  if ((effect.type ?? 'solid') !== 'text' || binding !== GEAR_BINDING) return undefined
  const code = (Math.floor(elapsedMs / GEAR_STEP_MS) % GEAR_CODES) - 1
  return shownLabel(binding, { available: true, type: 'int32', number: code }) ?? String(code)
}

function matchingValue(rule: LedColorRule): number {
  const value = deviceFloat(rule.value ?? 0)
  switch (rule.op ?? 'at_or_above') {
    case 'above':
      return value + NUDGE
    case 'below':
      return value - NUDGE
    case 'not_equal':
      return value + 1
    case 'bit_set':
      return 2 ** (value - 1)
    default:
      return value
  }
}

function watchedValue(effect: LedEffect, elapsedMs: number): number | undefined {
  const rules = effect.color_rules ?? []
  if (rules.length === 0) return undefined
  const step = Math.floor(elapsedMs / RULE_STEP_MS) % (rules.length + 1)
  const rule = rules[step - 1]
  if (rule) return matchingValue(rule)
  const held = rules[rules.length - 1]
  const since = elapsedMs % RULE_STEP_MS
  return held && since < (held.hold_ms ?? 0) ? matchingValue(held) : undefined
}

export function previewDrive(effect: LedEffect, elapsedMs: number): PlayedDrive {
  if (telemetryIsLive()) {
    const { present, value: watched } = liveReading(effect.condition_source?.binding)
    return { ...liveShown(effect), present, watched }
  }
  return { valueText: gearText(effect, elapsedMs), watched: watchedValue(effect, elapsedMs) }
}

function boardText(value: TelemetryValue): string | undefined {
  if (!value.available) return undefined
  if (value.type === 'text') return value.text
  if (value.type === 'boolean') return value.number ? '1' : '0'
  return transformedBody(WHOLE_NUMBER, value)
}

export function liveReading(binding: string | undefined): Reading {
  const value = readLiveValue(binding)
  return { present: value.available, value: conditionValue(value) }
}

export function liveShown(effect: LedEffect): ShownValue {
  const source = readLiveValue(effect.source?.binding)
  return {
    value: conditionValue(source),
    valueText: shownLabel(effect.source?.binding, source) ?? boardText(source)
  }
}

export function previewNote(effect: LedEffect): string {
  if (telemetryIsLive()) return t('modules.previewValues.liveValues')
  const gear = gearText(effect, 0) !== undefined
  const rules = (effect.color_rules ?? []).length > 0
  if (gear && rules) {
    return t('modules.previewValues.theGearStepsFromReverse')
  }
  if (gear) return t('modules.previewValues.theGearStepsFromReverse2')
  if (rules) return t('modules.previewValues.everyColourRuleIsHeld')
  return ''
}
