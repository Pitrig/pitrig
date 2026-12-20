import { COLOR_FIELD_NAMES, MAXIMUM_REAL_MAGNITUDE, REAL_FIELD_NAMES } from '../configuration-schema'
import { TELEMETRY_CATALOG } from '../telemetry-catalog'
import { t } from '../ui-text'

const COLOR_PATTERN = /^#(?:[0-9a-fA-F]{2})?[0-9a-fA-F]{6}$/

export const DEFAULT_TEXT_BINDING = 'vehicle.speed'

const BOOLEAN_VALUES = 'true, false'

const BINDINGS: ReadonlySet<string> = new Set<string>(TELEMETRY_CATALOG.map(({ name }) => name))

export type UnknownNames = 'reject' | 'accept'

export type DocumentRules = 'stored' | 'draft'

export function shownId(id: unknown): string {
  return typeof id === 'string' ? id : JSON.stringify(id)
}

export function widgetLabel(widget: { id?: string }): string {
  return t('validation.structure.widgetId', { id: widget.id ?? '' })
}

export function badEnum(
  value: unknown,
  values: readonly string[],
  label: string,
  key: string
): string | undefined {
  if (value === undefined) return undefined
  return values.includes(value as string)
    ? undefined
    : t('validation.ledValues.labelSetsKeyToValue', { label, key, value: JSON.stringify(value), join: values.join(', ') })
}

export function badBoolean(value: unknown, label: string, key: string): string | undefined {
  if (value === undefined || typeof value === 'boolean') return undefined
  return t('validation.ledValues.labelSetsKeyToValue', { label, key, value: JSON.stringify(value), join: BOOLEAN_VALUES })
}

export type ListKind =
  | 'actions'
  | 'buttons'
  | 'colourRules'
  | 'colourStops'
  | 'conditions'
  | 'layers'
  | 'paletteColours'
  | 'parts'
  | 'rules'
  | 'runs'
  | 'sources'
  | 'sprites'
  | 'steps'
  | 'switchPositions'

export interface FieldList {
  field: string
}

function notAList(kind: ListKind | FieldList, label: string): string {
  return typeof kind === 'string'
    ? t(`validation.lists.${kind}.notAList`, { label })
    : t('validation.lists.field.notAList', { label, key: kind.field })
}

function tooMany(kind: ListKind | FieldList, label: string, length: number, capacity: number): string {
  return typeof kind === 'string'
    ? t(`validation.lists.${kind}.tooMany`, { label, length, capacity })
    : t('validation.lists.field.tooMany', { label, key: kind.field, length, capacity })
}

function strayEntry(kind: ListKind | FieldList, label: string, stray: string): string {
  return typeof kind === 'string'
    ? t(`validation.lists.${kind}.stray`, { label, stray })
    : t('validation.lists.field.stray', { label, key: kind.field, stray })
}

export function badList(
  value: unknown,
  capacity: number,
  label: string,
  kind: ListKind | FieldList
): string | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) return notAList(kind, label)
  if (value.length > capacity) return tooMany(kind, label, value.length, capacity)
  const stray = value.findIndex(
    (entry) => typeof entry !== 'object' || entry === null || Array.isArray(entry)
  )
  return stray < 0 ? undefined : strayEntry(kind, label, JSON.stringify(value[stray]))
}

export function badColors(
  value: unknown,
  label: string,
  skipped: readonly string[] = []
): string | undefined {
  let error: string | undefined
  const walk = (entry: unknown, path: string): void => {
    if (error || entry === null || typeof entry !== 'object') return
    if (Array.isArray(entry)) {
      entry.forEach((item, index) => walk(item, `${path}[${index}]`))
      return
    }
    for (const [key, item] of Object.entries(entry)) {
      if (error) return
      if (skipped.includes(key)) continue
      if (COLOR_FIELD_NAMES.has(key)) {
        if (typeof item !== 'string' || !COLOR_PATTERN.test(item)) {
          error = t('validation.widgetValues.labelSetsPathToValue', {
            label,
            path: path ? `${path}.${key}` : key,
            value: JSON.stringify(item)
          })
          return
        }
        continue
      }
      walk(item, path ? `${path}.${key}` : key)
    }
  }
  walk(value, '')
  return error
}

export function badBinding(
  binding: string | undefined,
  fallback: string,
  label: string,
  what: string,
  unknownNames: UnknownNames = 'reject'
): string | undefined {
  const name = binding ?? fallback
  if (BINDINGS.has(name)) return undefined
  if (name === '') return t('validation.widgetValues.whatOfLabelHasNo', { what, label })
  return unknownNames === 'accept'
    ? undefined
    : t('validation.widgetValues.whatOfLabelReadsName', { what, label, name })
}

export function realFits(value: unknown): boolean {
  return (
    value === undefined ||
    (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= MAXIMUM_REAL_MAGNITUDE)
  )
}

export function badReal(value: unknown, label: string, key: string): string | undefined {
  return realFits(value)
    ? undefined
    : t('validation.ledValues.labelSetsKeyToSomething', { label, key })
}

const TRANSFORM_REAL_KEYS: ReadonlySet<string> = new Set(['scale', 'offset'])

function isRealField(parent: string, key: string): boolean {
  return (
    REAL_FIELD_NAMES.has(key) ||
    (TRANSFORM_REAL_KEYS.has(key) && parent.slice(parent.lastIndexOf('.') + 1) === 'transform')
  )
}

export function findRealError(value: unknown, path = ''): string | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const entries: [string, unknown][] = Array.isArray(value)
    ? value.map((item, index) => [`${path}[${index}]`, item])
    : Object.entries(value).map(([key, item]) => [path ? `${path}.${key}` : key, item])
  for (const [at, item] of entries) {
    const key = at.slice(at.lastIndexOf('.') + 1)
    if (typeof item === 'number' && isRealField(path, key) && !realFits(item)) {
      return t('validation.configuration.theValueAtPathIs', {
        path: at,
        value: JSON.stringify(item),
        maximum: MAXIMUM_REAL_MAGNITUDE
      })
    }
    const nested = findRealError(item, at)
    if (nested) return nested
  }
  return undefined
}
