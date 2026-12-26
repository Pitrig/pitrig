import {
  CONDITION_OPERATOR_VALUES,
  LED_CONDITION_MATCH_VALUES,
  LED_EVENT_VALUES,
  type LedCondition,
  type LedGroup
} from '../configuration-schema'
import { t } from '../ui-text'
import { badBinding, badEnum, type UnknownNames } from './values'

type RuleOwner = Pick<LedGroup, 'conditions' | 'condition_match' | 'hold_ms'>

function findMarginError(rule: LedCondition, label: string): string | undefined {
  const margin = rule.hysteresis ?? 0
  if (!Number.isFinite(margin) || margin < 0) {
    return t('validation.ledValues.labelSetsANegativeSwitchOff', { label })
  }
  return margin > 0 && !rule.binding
    ? t('validation.ledValues.labelHasAMarginButNoField', { label })
    : undefined
}

export function findRuleShapeError(owner: RuleOwner, label: string): string | undefined {
  const matchError = badEnum(owner.condition_match, LED_CONDITION_MATCH_VALUES, label, 'condition_match')
  if (matchError) return matchError
  for (const [index, rule] of (owner.conditions ?? []).entries()) {
    const enumError =
      badEnum(rule.op, CONDITION_OPERATOR_VALUES, label, `conditions[${index}].op`) ??
      badEnum(rule.event, LED_EVENT_VALUES, label, `conditions[${index}].event`)
    if (enumError) return enumError
    if (!Number.isFinite(rule.value ?? 0)) {
      return t('validation.widgetValues.ruleOfLabelComparesAgainst', { number: index + 1, label })
    }
  }
  return undefined
}

export function findRuleError(owner: RuleOwner, label: string): string | undefined {
  for (const [index, rule] of (owner.conditions ?? []).entries()) {
    const name = t('validation.ranges.ruleOfLabel', { number: index + 1, label })
    const marginError = findMarginError(rule, name)
    if (marginError) return marginError
    if ((rule.event ?? 'none') !== 'none' && !owner.hold_ms) {
      return t('validation.ledValues.labelWaitsForAChange', { label: name })
    }
  }
  return undefined
}

export function findRuleFieldError(
  owner: RuleOwner,
  label: string,
  unknownNames: UnknownNames,
  required = false
): string | undefined {
  for (const [index, rule] of (owner.conditions ?? []).entries()) {
    if (!rule.binding && !required) continue
    const what = t('inspector.conditionsEditor.ruleNumber', { number: index + 1 })
    const error = badBinding(rule.binding, '', label, what, unknownNames)
    if (error) return error
  }
  return undefined
}
