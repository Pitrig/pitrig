import { FIELD_RANGES } from '@shared/configuration-schema'

export interface FieldLimits {
  min?: number
  max?: number
  allowZero?: boolean
}

export function limitsOf(owner: string, key: string): FieldLimits {
  const range = FIELD_RANGES[owner]?.find((entry) => entry.key === key)
  if (!range) return {}
  return { min: range.minimum, max: range.maximum, allowZero: range.zeroMeansOff }
}
