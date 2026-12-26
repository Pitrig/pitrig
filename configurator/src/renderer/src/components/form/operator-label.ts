import type { ConditionOperator } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'

const OPERATOR_LABELS = {
  above: 'inspector.conditionOperators.above',
  at_or_above: 'inspector.conditionOperators.atOrAbove',
  below: 'inspector.conditionOperators.below',
  at_or_below: 'inspector.conditionOperators.atOrBelow',
  equal: 'inspector.conditionOperators.equal',
  not_equal: 'inspector.conditionOperators.notEqual',
  bit_set: 'inspector.conditionOperators.bitSet',
  unavailable: 'inspector.conditionOperators.unavailable'
} as const satisfies Record<ConditionOperator, string>

export function operatorLabel(operator: ConditionOperator): string {
  return t(OPERATOR_LABELS[operator])
}
