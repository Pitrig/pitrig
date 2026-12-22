import type { ConditionOperator } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { operatorsFor } from '@shared/widget-conditions'
import { SelectInput } from './fields'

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

export function ConditionOperatorInput({ value, binding, onChange }: {
  value: ConditionOperator | undefined
  binding: string | undefined
  onChange: (value: ConditionOperator) => void
}): React.JSX.Element {
  return (
    <SelectInput
      value={value ?? 'at_or_above'}
      options={operatorsFor(binding)}
      labelOf={(operator) => t(OPERATOR_LABELS[operator])}
      onChange={onChange}
    />
  )
}
