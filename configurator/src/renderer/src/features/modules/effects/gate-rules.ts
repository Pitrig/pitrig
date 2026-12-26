import type {
  ConditionOperator,
  LedCondition,
  LedConditionMatch,
  LedEffect,
  LedEvent,
  LedGate,
  LedGroup
} from '@shared/configuration-schema'
import { gateRules, waitsForChange } from '@shared/led-rules'
import { TELEMETRY_CATALOG, type TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { defaultRule, fitRule, operatorsFor } from '@shared/widget-conditions'
import { wholeValue } from '../field-values'

type FieldEvent = Exclude<LedEvent, 'none'>
export type RuleChoice = ConditionOperator | FieldEvent
export type RulesChange = (rules: readonly LedCondition[]) => readonly LedCondition[]

const EVENTS: readonly FieldEvent[] = ['changed', 'increased', 'decreased']
const WITH_MARGIN: ReadonlySet<RuleChoice> = new Set([
  'above',
  'at_or_above',
  'below',
  'at_or_below'
])
export const DEFAULT_FIELD = 'engine.rpm_percent'
const DEFAULT_THRESHOLD = 1
const DEFAULT_SHOW_MS = 3000

export function watchedField(binding: string | undefined): TelemetryCatalogEntry | undefined {
  return TELEMETRY_CATALOG.find(({ name }) => name === binding)
}

export function shownUnit(field: TelemetryCatalogEntry | undefined): string | undefined {
  return field?.unit && field.unit !== 'source' ? field.unit : undefined
}

function isEvent(choice: RuleChoice): choice is FieldEvent {
  return EVENTS.some((event) => event === choice)
}

export function choiceOf({ event = 'none', op = 'at_or_above' }: LedCondition): RuleChoice {
  return event === 'none' ? op : event
}

export function choicesFor(binding: string | undefined): readonly RuleChoice[] {
  const isText = watchedField(binding)?.type === 'text'
  return isText ? operatorsFor(binding) : [...operatorsFor(binding), ...EVENTS]
}

export function comparesValue(rule: LedCondition): boolean {
  return !waitsForChange(rule) && rule.op !== 'unavailable'
}

export function takesMargin(rule: LedCondition): boolean {
  return WITH_MARGIN.has(choiceOf(rule))
}

export function freshRule(binding: string = DEFAULT_FIELD): LedCondition {
  return { binding, ...defaultRule(binding, DEFAULT_THRESHOLD) }
}

export function withChoice(rule: LedCondition, choice: RuleChoice): LedCondition {
  const { binding, hysteresis, value } = rule
  const field = binding ? { binding } : {}
  if (isEvent(choice)) return { ...field, event: choice }
  const margin = WITH_MARGIN.has(choice) && hysteresis ? { hysteresis } : {}
  return {
    ...field,
    ...margin,
    op: choice,
    value: value ?? defaultRule(binding, DEFAULT_THRESHOLD).value
  }
}

export function withField(rule: LedCondition, binding: string): LedCondition {
  if (!waitsForChange(rule)) return { ...fitRule(rule, binding), binding }
  return choicesFor(binding).includes(choiceOf(rule)) ? { ...rule, binding } : freshRule(binding)
}

export function rulesOf(effect: LedEffect): readonly LedCondition[] {
  const { conditions = [], hysteresis } = effect
  return gateRules(effect).map((rule, index) => {
    const isShared = !conditions[index]?.binding
    return isShared && hysteresis && takesMargin(rule) ? { ...rule, hysteresis } : rule
  })
}

function written(rule: LedCondition, shared: string | undefined, margin: number): LedCondition {
  const { binding, hysteresis = 0, ...test } = rule
  const own = takesMargin(rule) ? hysteresis : 0
  const isShared = binding === shared && (own === margin || !takesMargin(rule))
  if (!binding || isShared) return test
  return { binding, ...(own > 0 ? { hysteresis: own } : {}), ...test }
}

function writeRules(effect: LedEffect, rules: readonly LedCondition[]): void {
  const isColored = (effect.color_rules ?? []).length > 0
  const shared = (isColored && effect.condition_source?.binding) || rules[0]?.binding
  if (shared) effect.condition_source = { ...effect.condition_source, binding: shared }
  else delete effect.condition_source
  const first = rules.find((rule) => rule.binding === shared && takesMargin(rule))
  const margin = first?.hysteresis ?? 0
  if (margin > 0) effect.hysteresis = margin
  else delete effect.hysteresis
  effect.conditions = rules.map((rule) => written(rule, shared, margin))
}

function waitsForEvent({ conditions = [] }: LedEffect | LedGroup): boolean {
  return conditions.some(waitsForChange)
}

function changeKept(owner: LedEffect | LedGroup, change: () => void, addedHold = false): void {
  const waited = waitsForEvent(owner)
  change()
  const waits = waitsForEvent(owner)
  const rules = (owner.conditions ?? []).length
  if (rules < 2) delete owner.condition_match
  if (waits && !owner.hold_ms) owner.hold_ms = DEFAULT_SHOW_MS
  if (!waited || waits || owner.hold_ms !== DEFAULT_SHOW_MS) return
  if (addedHold || rules === 0) delete owner.hold_ms
}

export function changeRules(effect: LedEffect, change: RulesChange, addedHold?: boolean): void {
  changeKept(effect, () => writeRules(effect, change(rulesOf(effect))), addedHold)
}

export function changeGroupRules(
  group: LedGroup,
  change: RulesChange,
  addedHold?: boolean
): void {
  const write = (): void => {
    const rules = change(group.conditions ?? [])
    if (rules.length > 0) group.conditions = [...rules]
    else delete group.conditions
  }
  changeKept(group, write, addedHold)
}

export function applyMatch(owner: LedEffect | LedGroup, match: LedConditionMatch): void {
  if (match === 'any') delete owner.condition_match
  else owner.condition_match = match
}

export function applyHold(owner: LedEffect | LedGroup, value: number): void {
  const hold = wholeValue('LedEffect', 'hold_ms', value)
  if (hold === 0 && waitsForEvent(owner)) return
  owner.hold_ms = hold
}

export function applyFade(effect: LedEffect, value: number): void {
  const fade = wholeValue('LedEffect', 'fade_ms', value)
  if (fade > 0) effect.fade_ms = fade
  else delete effect.fade_ms
}

export function applyGate(effect: LedEffect, gate: LedGate): void {
  effect.gate = gate
  if (gate !== 'conditions') {
    changeKept(effect, () => delete effect.conditions)
    if ((effect.color_rules ?? []).length === 0) delete effect.condition_source
  } else if ((effect.conditions ?? []).length === 0) {
    changeRules(effect, () => [freshRule(effect.condition_source?.binding)])
  }
}

export function applyColorField(effect: LedEffect, binding: string): void {
  const rules = rulesOf(effect)
  if (binding) effect.condition_source = { ...effect.condition_source, binding }
  else delete effect.condition_source
  effect.color_rules = (effect.color_rules ?? []).map((rule) => fitRule(rule, binding))
  if (effect.gate === 'conditions') writeRules(effect, rules)
}

export function releaseColorField(effect: LedEffect): void {
  if ((effect.color_rules ?? []).length > 0) return
  if (effect.gate === 'conditions') writeRules(effect, rulesOf(effect))
  else delete effect.condition_source
}
