import type { LedCondition, LedEffect, LedGroup } from './configuration-schema'

export function gateRules(effect: LedEffect): readonly LedCondition[] {
  if (effect.gate !== 'conditions') return []
  const source = effect.condition_source?.binding
  const rules = effect.conditions ?? []
  return source ? rules.map((rule) => (rule.binding ? rule : { ...rule, binding: source })) : rules
}

export function waitsForChange({ event = 'none' }: LedCondition): boolean {
  return event !== 'none'
}

export function groupOf(
  groups: readonly LedGroup[] | undefined,
  effect: LedEffect
): LedGroup | undefined {
  return effect.group ? groups?.find(({ id }) => id === effect.group) : undefined
}
