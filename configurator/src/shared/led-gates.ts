import type { LedCondition, LedConditionMatch, LedEvent } from './configuration-schema'
import { deviceFloat } from './contract-number'
import { waitsForChange } from './led-rules'
import { ruleMatches } from './widget-style'

export interface Reading {
  value?: number
  present: boolean
}

export type ReadField = (binding: string | undefined) => Reading

interface RuleState {
  seen?: number
  held: boolean
}

export interface GateState {
  holding: boolean
  holdUntilMs: number
  rules: RuleState[]
}

export interface GateRules {
  conditions: readonly LedCondition[]
  match?: LedConditionMatch
  source?: string
  hysteresis?: number
}

export function newGateState(): GateState {
  return { holding: false, holdUntilMs: 0, rules: [] }
}

function moved(event: LedEvent, from: number | undefined, to: number | undefined): boolean {
  if (from === undefined || to === undefined) return false
  if (event === 'increased') return to > from
  return event === 'decreased' ? to < from : to !== from
}

export function rulesMatch(gate: GateRules, state: GateState, read: ReadField): boolean {
  const isOneField = !gate.conditions.some((rule) => rule.binding || waitsForChange(rule))
  const matches = gate.conditions.map((rule, index) => {
    const watching = (state.rules[index] ??= { held: false })
    const { value, present } = read(rule.binding || gate.source)
    const isEased = state.holding && (isOneField || watching.held)
    const margin = rule.binding ? rule.hysteresis : gate.hysteresis
    const event = rule.event ?? 'none'
    const seen = watching.seen
    watching.seen = value
    watching.held =
      event === 'none'
        ? ruleMatches(rule, value, present, isEased ? deviceFloat(margin ?? 0) : 0)
        : moved(event, seen, value)
    return watching.held
  })
  return gate.match === 'all' ? matches.every(Boolean) : matches.some(Boolean)
}

export function gateHolds(
  state: GateState,
  matched: boolean,
  holdMs: number | undefined,
  nowMs: number
): boolean {
  if (matched) {
    state.holding = true
    state.holdUntilMs = nowMs + (holdMs ?? 0)
  } else if (nowMs >= state.holdUntilMs) {
    state.holding = false
  }
  return state.holding
}
