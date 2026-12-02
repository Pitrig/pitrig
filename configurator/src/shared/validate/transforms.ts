import type { TimeTransform, ValueTransform } from '../configuration-schema'
import { TELEMETRY_CATALOG, TELEMETRY_QUANTITIES, type TelemetryValueType } from '../telemetry-catalog'
import { MAXIMUM_TRANSFORM_DECIMALS } from '../value-transform'
import { t } from '../ui-text'
import type { UnknownNames } from './values'

const FIELD_TYPES: ReadonlyMap<string, TelemetryValueType> = new Map(
  TELEMETRY_CATALOG.map(({ name, type }) => [name, type])
)

const FIELD_UNITS: ReadonlyMap<string, string> = new Map(
  TELEMETRY_CATALOG.map(({ name, unit }) => [name, unit])
)
const QUANTITY_UNIT_OF_FIELD: ReadonlyMap<string, string> = new Map(
  Object.values(TELEMETRY_QUANTITIES).map((quantity) => [quantity.field, quantity.unit])
)
const MAXIMUM_SIGNIFICANT_DIGITS = 9

function followedUnitError(
  transform: ValueTransform | undefined,
  binding: string,
  names: { label: string; what: string },
  unknownNames: UnknownNames
): string | undefined {
  const unit = transform?.unit
  if (!unit) return undefined
  const quantityUnit = QUANTITY_UNIT_OF_FIELD.get(unit)
  if (quantityUnit === undefined) {
    if (unknownNames === 'accept' && !FIELD_UNITS.has(unit)) return undefined
    return t('validation.transforms.unitIsNotAUnitsField', { ...names, unit })
  }
  if (transform?.type !== 'number' || FIELD_UNITS.get(binding) !== quantityUnit) {
    return t('validation.transforms.unitDoesNotFit', { ...names, unit, binding })
  }
  return undefined
}

const READS: Record<NonNullable<TimeTransform['format']>, TelemetryValueType> = {
  duration_ms: 'uint32',
  clock_ms: 'uint32',
  signed_duration_ms: 'int32',
  compact_duration_ms: 'uint32',
  compact_clock_ms: 'uint32',
  signed_digits_ms: 'int32',
  split_ms: 'uint32',
  hours_minutes_ms: 'uint32',
  minutes_ms: 'uint32',
  seconds_ms: 'uint32',
  lap_ms: 'uint32'
}

export function transformError(
  transform: ValueTransform | undefined,
  binding: string,
  label: string,
  what: string,
  unknownNames: UnknownNames = 'reject'
): string | undefined {
  const type = FIELD_TYPES.get(binding)
  if (type === undefined) return undefined
  const unitError = followedUnitError(transform, binding, { label, what }, unknownNames)
  if (unitError) return unitError
  const kind = transform?.type ?? 'none'
  if (kind === 'none') return undefined

  if (kind === 'time') {
    const format = transform?.format
    if (format === undefined || !(format in READS)) {
      return t('validation.transforms.whatOfLabelIsA', { what: what, label: label })
    }
    if (type === READS[format]) return undefined
    const counted = READS[format] === 'int32' ? t('validation.transforms.aSigned') : t('validation.transforms.anUnsigned')
    return t('validation.transforms.whatOfLabelTimesBinding', { what: what, label: label, binding: binding, type: type, _ms: format.replace('_ms', ''), counted: counted })
  }

  if (type === 'boolean') {
    return t('validation.transforms.whatOfLabelPutsA', { what: what, label: label, binding: binding })
  }
  const decimals = transform?.decimals ?? 0
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > MAXIMUM_TRANSFORM_DECIMALS) {
    return t('validation.transforms.whatOfLabelAsksFor', { what: what, label: label, decimals: decimals, mAXIMUM_TRANSFORM_DECIMALS: MAXIMUM_TRANSFORM_DECIMALS })
  }
  if (!Number.isFinite(transform?.scale ?? 1) || !Number.isFinite(transform?.offset ?? 0)) {
    return t('validation.transforms.whatOfLabelScalesBinding', { what: what, label: label, binding: binding })
  }
  const significant = transform?.significant ?? 0
  if (!Number.isInteger(significant) || significant < 0 || significant > MAXIMUM_SIGNIFICANT_DIGITS) {
    return t('validation.transforms.significantOutOfRange', { what, label, significant })
  }
  return undefined
}
