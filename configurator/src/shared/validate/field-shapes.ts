import {
  SCHEMA_CHILD_TYPES,
  SCHEMA_FIELDS,
  SCHEMA_VARIANT_ARRAYS,
  SCHEMA_WIDGET_STRUCTS,
  type ApplicationConfiguration,
  type FieldShape
} from '../configuration-schema'
import { t } from '../ui-text'
import type { ProblemSite } from './structure'
import { badBoolean, badEnum, badList, widgetLabel } from './values'

const ROOT_STRUCT = 'ApplicationConfiguration'

const ENCODER = new TextEncoder()

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function badNumber(owner: string, key: string): string {
  return t('validation.ranges.ownerSetsKeyToSomething', { owner, key })
}

function badInteger(value: unknown, shape: FieldShape, owner: string, key: string): string | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return badNumber(owner, key)
  if (shape.zeroMeansOff && value === 0) return undefined
  const minimum = shape.minimum ?? Number.MIN_SAFE_INTEGER
  const maximum = shape.maximum ?? Number.MAX_SAFE_INTEGER
  if (Number.isInteger(value) && value >= minimum && value <= maximum) return undefined
  const window = t('validation.ranges.minimumToMaximum', { minimum, maximum })
  const range = shape.zeroMeansOff ? t('validation.ranges.text0OrWindow', { window }) : window
  return t('validation.ranges.ownerSetsKeyToValue', { owner, key, value, range })
}

function badText(value: unknown, shape: FieldShape, owner: string, key: string, here: string): string | undefined {
  if (typeof value !== 'string') {
    return t('validation.schemaKeys.labelSetsKeyToValueNotText', { label: owner, key, value: JSON.stringify(value) })
  }
  const capacity = shape.capacity ?? Number.POSITIVE_INFINITY
  const bytes = ENCODER.encode(value).byteLength
  return bytes < capacity
    ? undefined
    : t('validation.schemaKeys.hereIsBytesBytesThe', { here, bytes, capacity: capacity - 1 })
}

function badScalar(value: unknown, shape: FieldShape, owner: string, key: string, here: string): string | undefined {
  switch (shape.kind) {
    case 'boolean':
      return badBoolean(value, owner, key)
    case 'integer':
      return badInteger(value, shape, owner, key)
    case 'real':
      return typeof value === 'number' && Number.isFinite(value) ? undefined : badNumber(owner, key)
    case 'text':
      return badText(value, shape, owner, key, here)
    case 'choice':
      return badEnum(value, shape.values ?? [], owner, key)
    default:
      return undefined
  }
}

function widgetStructOf(item: unknown): string | undefined {
  return isObject(item) && typeof item.type === 'string' ? SCHEMA_WIDGET_STRUCTS[item.type] : undefined
}

function findListError(
  value: unknown,
  shape: FieldShape,
  struct: string,
  key: string,
  owner: string,
  here: string,
  site: ProblemSite
): string | undefined {
  const listError = badList(value, shape.capacity ?? Number.POSITIVE_INFINITY, owner || key, { field: key })
  if (listError || !Array.isArray(value)) return listError
  const widgets = SCHEMA_VARIANT_ARRAYS[struct]?.includes(key) ?? false
  for (const [index, item] of value.entries()) {
    const itemStruct = widgets ? widgetStructOf(item) : SCHEMA_CHILD_TYPES[struct]?.[key]
    if (!itemStruct || !isObject(item)) continue
    const id = typeof item.id === 'string' ? item.id : undefined
    const itemOwner = widgets ? widgetLabel({ id }) : `${here}[${index}]`
    const error = findObjectError(item, itemStruct, itemOwner, site)
    if (error) {
      if (widgets && site.widgetId === undefined && id !== undefined) site.widgetId = id
      return error
    }
  }
  return undefined
}

function findObjectError(node: unknown, struct: string, owner: string, site: ProblemSite): string | undefined {
  if (!isObject(node)) return t('validation.schemaKeys.hereMustBeAnObject', { here: owner })
  const shapes = SCHEMA_FIELDS[struct] ?? {}
  for (const [key, value] of Object.entries(node)) {
    const shape = shapes[key]
    if (shape === undefined || value === undefined) continue
    const here = owner ? `${owner}.${key}` : key
    let error: string | undefined
    if (shape.kind === 'list') {
      error = findListError(value, shape, struct, key, owner, here, site)
    } else if (shape.kind === 'object') {
      const child = SCHEMA_CHILD_TYPES[struct]?.[key]
      error = !isObject(value)
        ? t('validation.schemaKeys.hereMustBeAnObject', { here })
        : child !== undefined && SCHEMA_FIELDS[child] !== undefined
          ? findObjectError(value, child, here, site)
          : undefined
    } else {
      error = badScalar(value, shape, owner || key, key, here)
    }
    if (error) return error
  }
  return undefined
}

export function findFieldShapeError(
  configuration: ApplicationConfiguration,
  site: ProblemSite = {}
): string | undefined {
  return findObjectError(configuration, ROOT_STRUCT, '', site)
}
