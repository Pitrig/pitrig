import type { ConditionOperator } from '@shared/configuration-schema'
import { operatorsFor } from '@shared/widget-conditions'
import { SelectInput } from './fields'
import { operatorLabel } from './operator-label'

export function ConditionOperatorInput({ value, binding, onChange }: {
  value: ConditionOperator | undefined
  binding: string | undefined
  onChange: (value: ConditionOperator) => void
}): React.JSX.Element {
  const shown = value ?? 'at_or_above'
  const offered = operatorsFor(binding)
  return (
    <SelectInput
      value={shown}
      options={offered.includes(shown) ? offered : [shown, ...offered]}
      labelOf={operatorLabel}
      onChange={onChange}
    />
  )
}
