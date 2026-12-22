import type { LedEffect } from '@shared/configuration-schema'
import { fitRule } from '@shared/widget-conditions'

export const DEFAULT_WATCHED_BINDING = 'engine.rpm_percent'

export function applyWatchedBinding(effect: LedEffect, binding: string): void {
  if (!binding) {
    delete effect.condition_source
    return
  }
  effect.condition_source = { ...effect.condition_source, binding }
  if (effect.conditions) effect.conditions = effect.conditions.map((rule) => fitRule(rule, binding))
  if (effect.color_rules) effect.color_rules = effect.color_rules.map((rule) => fitRule(rule, binding))
}

export function releaseWatchedBinding(effect: LedEffect): void {
  if (effect.gate === 'conditions' || (effect.color_rules ?? []).length > 0) return
  delete effect.condition_source
}
