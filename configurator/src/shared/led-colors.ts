import { isSetColor } from './color-alpha'
import type { LedEffect, RgbColor } from './configuration-schema'
import { ruleMatches } from './widget-style'

export interface LayerColors {
  ink: RgbColor
  tint?: RgbColor
  background?: RgbColor
  blinkMs?: number
  sinceMs?: number
}

export interface LedRuleState {
  applied: number
  startedMs: number
  holdUntilMs: number
}

export function newRuleState(): LedRuleState {
  return { applied: -1, startedMs: 0, holdUntilMs: 0 }
}

function appliedRule(
  effect: LedEffect,
  watched: number | undefined,
  present: boolean | undefined,
  state: LedRuleState,
  nowMs: number
): number {
  const rules = effect.color_rules ?? []
  let applied = rules.findIndex((rule) => ruleMatches(rule, watched, present))
  if (applied >= 0) {
    state.holdUntilMs = nowMs + (rules[applied]?.hold_ms ?? 0)
  } else if (state.applied >= 0 && state.applied < rules.length && nowMs < state.holdUntilMs) {
    applied = state.applied
  }
  if (applied !== state.applied) {
    state.applied = applied
    state.startedMs = nowMs
  }
  return applied
}

export function colorsOf(
  effect: LedEffect,
  watched: number | undefined,
  present: boolean | undefined,
  state: LedRuleState,
  nowMs: number
): LayerColors {
  const colors: LayerColors = { ink: effect.color ?? '#ffffff' }
  if (isSetColor(effect.background_color)) colors.background = effect.background_color
  const applied = appliedRule(effect, watched, present, state, nowMs)
  const rule = (effect.color_rules ?? [])[applied]
  if (applied < 0 || !rule) return colors
  if (isSetColor(rule.color)) {
    colors.tint = rule.color
    colors.ink = rule.color
  }
  if (isSetColor(rule.background_color)) colors.background = rule.background_color
  if (rule.blink_ms) colors.blinkMs = rule.blink_ms
  colors.sinceMs = state.startedMs
  return colors
}
