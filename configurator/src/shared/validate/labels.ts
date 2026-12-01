import {
  FIELD_LABEL_CAPACITY,
  MAXIMUM_FIELD_LABELS,
  MAXIMUM_LABEL_SETS,
  MAXIMUM_MODULE_LABEL_SETS,
  type ApplicationConfiguration,
  type FieldLabelSet
} from '../configuration-schema'
import { TELEMETRY_CATALOG } from '../telemetry-catalog'
import { textBytes } from '../value-format'
import { t } from '../ui-text'
import type { UnknownNames } from './values'

const CODED_TYPES: ReadonlySet<string> = new Set(['int32', 'uint32', 'boolean'])
const KNOWN_FIELDS: ReadonlySet<string> = new Set(TELEMETRY_CATALOG.map((entry) => entry.name))
const CODED_FIELDS: ReadonlySet<string> = new Set(
  TELEMETRY_CATALOG.filter((entry) => CODED_TYPES.has(entry.type)).map((entry) => entry.name)
)

function badWords(set: FieldLabelSet): boolean {
  const labels = set.labels ?? []
  const codes = new Set(labels.map((label) => label.code ?? 0))
  return (
    labels.length === 0 ||
    labels.length > MAXIMUM_FIELD_LABELS ||
    codes.size !== labels.length ||
    labels.some(
      (label) =>
        !Number.isInteger(label.code ?? 0) ||
        !label.text ||
        textBytes(label.text) >= FIELD_LABEL_CAPACITY
    )
  )
}

function badSet(set: FieldLabelSet, unknownNames: UnknownNames): boolean {
  if (set.field !== undefined && !KNOWN_FIELDS.has(set.field) && unknownNames === 'accept') {
    return false
  }
  return set.field === undefined || !CODED_FIELDS.has(set.field) || badWords(set)
}

function setsError(
  sets: readonly FieldLabelSet[] | undefined,
  limit: number,
  unknownNames: UnknownNames
): string | undefined {
  if (!sets) return undefined
  if (sets.length > limit) {
    return t('validation.labels.tooManySets', { length: sets.length, count: limit })
  }
  const seen = new Set<string>()
  for (const set of sets) {
    const repeated = set.field !== undefined && seen.has(set.field)
    if (set.field !== undefined) seen.add(set.field)
    if (repeated || badSet(set, unknownNames)) {
      return t('validation.labels.badLabelSet', { field: set.field ?? '?', count: MAXIMUM_FIELD_LABELS })
    }
  }
  return undefined
}

export function findLabelSetError(
  configuration: ApplicationConfiguration,
  unknownNames: UnknownNames
): string | undefined {
  return (
    setsError(configuration.dashboard?.labels, MAXIMUM_LABEL_SETS, unknownNames) ??
    setsError(configuration.labels, MAXIMUM_MODULE_LABEL_SETS, unknownNames)
  )
}
