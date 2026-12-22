import {
  CONDITION_OPERATOR_VALUES,
  type ConditionOperator,
  type ValueCondition
} from './configuration-schema'
import { TELEMETRY_CATALOG } from './telemetry-catalog'

export {
  MINIMUM_BLINK_MS,
  MAXIMUM_BLINK_MS,
  MAXIMUM_HOLD_MS
} from './configuration-schema'

type WatchedKind = 'boolean' | 'bitmask' | 'number'

const OPERATORS: Readonly<Record<WatchedKind, readonly ConditionOperator[]>> = {
  boolean: ['equal', 'not_equal', 'unavailable'],
  bitmask: ['bit_set', 'equal', 'not_equal', 'unavailable'],
  number: CONDITION_OPERATOR_VALUES.filter((operator) => operator !== 'bit_set')
}

const DEFAULT_OPERATOR: Readonly<Record<WatchedKind, ConditionOperator>> = {
  boolean: 'equal',
  bitmask: 'bit_set',
  number: 'at_or_above'
}

const HIGHEST_BIT = 32
const BITMASK_LIMIT = 2 ** 32

function watchedKind(binding: string | undefined): WatchedKind {
  const field = TELEMETRY_CATALOG.find(({ name }) => name === binding)
  if (field?.type === 'boolean') return 'boolean'
  return field?.unit === 'bitmask' ? 'bitmask' : 'number'
}

export function operatorsFor(binding: string | undefined): readonly ConditionOperator[] {
  return OPERATORS[watchedKind(binding)]
}

export function defaultRule(binding: string | undefined, threshold: number): Required<ValueCondition> {
  const kind = watchedKind(binding)
  return { op: DEFAULT_OPERATOR[kind], value: kind === 'number' ? threshold : 1 }
}

export function fitRule<Rule extends ValueCondition>(rule: Rule, binding: string): Rule {
  const offered = operatorsFor(binding).includes(rule.op ?? 'at_or_above')
  const fitted = offered ? rule : { ...rule, ...defaultRule(binding, rule.value ?? 0) }
  if (watchedKind(binding) !== 'boolean') return fitted
  return { ...fitted, value: (rule.value ?? 0) >= 1 ? 1 : 0 }
}

export function bitSet(value: number, bit: number): boolean {
  if (!(bit >= 1 && bit <= HIGHEST_BIT) || !(value >= 0 && value < BITMASK_LIMIT)) return false
  return ((Math.trunc(value) >>> (Math.trunc(bit) - 1)) & 1) === 1
}
