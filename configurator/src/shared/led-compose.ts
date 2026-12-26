import type {
  HardwareDeviceConfiguration,
  LedEffect,
  LedGroup,
  RgbColor
} from './configuration-schema'
import { newRuleState, type LedRuleState } from './led-colors'
import { levelOf, newFadeState, turnFade, type FadeState } from './led-fade'
import {
  gateHolds,
  newGateState,
  rulesMatch,
  type GateState,
  type ReadField,
  type Reading
} from './led-gates'
import { paintOutput } from './led-paint'
import { showsInProfile } from './led-profiles'

export interface ShownValue {
  value?: number
  valueText?: string
}

interface LayerState {
  startedMs: number
  gate: GateState
  fade: FadeState
  rules: LedRuleState
  watched: Reading
  shown: ShownValue
}

export interface ComposerState {
  layers: LayerState[]
  groups: GateState[]
}

export interface ComposeInput {
  nowMs: number
  idle: boolean
  groups?: readonly LedGroup[]
  profile?: number
  read: ReadField
  shown: readonly ShownValue[]
}

export interface Composition {
  frame: RgbColor[]
  order: readonly number[]
}

export function newComposerState(): ComposerState {
  return { layers: [], groups: [] }
}

function newLayerState(): LayerState {
  return {
    startedMs: 0,
    gate: newGateState(),
    fade: newFadeState(),
    rules: newRuleState(),
    watched: { present: false },
    shown: {}
  }
}

function fitted<State>(states: State[], count: number, create: () => State): State[] {
  while (states.length < count) states.push(create())
  states.length = count
  return states
}

function gateMatches(effect: LedEffect, state: GateState, input: ComposeInput): boolean {
  const gate = effect.gate ?? 'always'
  if (gate !== 'conditions') return gate === 'always' || input.idle
  const rules = {
    conditions: effect.conditions ?? [],
    match: effect.condition_match,
    source: effect.condition_source?.binding,
    hysteresis: effect.hysteresis
  }
  return rules.conditions.length > 0 && rulesMatch(rules, state, input.read)
}

function litGroups(input: ComposeInput, states: GateState[]): Map<string | undefined, boolean> {
  const groups = input.groups ?? []
  fitted(states, groups.length, newGateState)
  return new Map(
    groups.map((group, index) => {
      const state = states[index] as GateState
      const conditions = group.conditions ?? []
      const matched =
        conditions.length === 0 ||
        rulesMatch({ conditions, match: group.condition_match }, state, input.read)
      const holds = gateHolds(state, matched, group.hold_ms, input.nowMs)
      const shows = group.enabled !== false && showsInProfile(group, input.profile ?? 1)
      return [group.id, holds && shows]
    })
  )
}

function orderByActivation(order: number[], states: readonly LayerState[]): number[] {
  for (let slot = 1; slot < order.length; ++slot) {
    const index = order[slot] as number
    const started = states[index]?.startedMs ?? 0
    let place = slot
    while (place > 0 && (states[order[place - 1] as number]?.startedMs ?? 0) > started) {
      order[place] = order[place - 1] as number
      --place
    }
    order[place] = index
  }
  return order
}

export function composeOutput(
  device: HardwareDeviceConfiguration,
  input: ComposeInput,
  state: ComposerState
): Composition {
  const effects = device.effects ?? []
  const states = fitted(state.layers, effects.length, newLayerState)
  const groups = litGroups(input, state.groups)
  const levels = effects.map((effect, index) => {
    const layer = states[index] as LayerState
    const matched = gateMatches(effect, layer.gate, input)
    const holds = gateHolds(layer.gate, matched, effect.hold_ms, input.nowMs)
    const lit = holds && (!effect.group || (groups.get(effect.group) ?? true))
    if (lit && !layer.fade.lit) layer.startedMs = input.nowMs
    if (lit) {
      layer.watched = input.read(effect.condition_source?.binding)
      layer.shown = input.shown[index] ?? {}
    }
    turnFade(layer.fade, lit, effect.fade_ms, input.nowMs)
    return levelOf(layer.fade, effect.fade_ms, input.nowMs)
  })
  const active = levels.flatMap((level, index) => (level === 0 ? [] : [index]))
  const order = orderByActivation(active, states)
  const lit = order.map((index) => states[index] as LayerState)
  const frame = paintOutput(
    { ...device, effects: order.map((index) => effects[index] as LedEffect) },
    {
      elapsedMs: input.nowMs,
      levels: order.map((index) => levels[index] ?? 0),
      watched: lit.map(({ watched }) => watched.value),
      present: lit.map(({ watched }) => watched.present),
      values: lit.map(({ shown }) => shown.value),
      valueText: lit.map(({ shown }) => shown.valueText),
      states: lit.map(({ rules }) => rules),
      startedMs: lit.map(({ startedMs }) => startedMs)
    }
  )
  return { frame, order }
}
