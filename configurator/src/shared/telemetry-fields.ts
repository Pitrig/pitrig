import {
  OWN_FIELD_MARKS,
  OWN_FIELD_TYPES,
  TELEMETRY_CATALOG,
  type TelemetryCatalogEntry,
  type TelemetryValueType
} from './telemetry-catalog'
import { t } from './ui-text'

export const OWN_FIELD_CATEGORY = 'own'

export function ownBinding(id: string): string {
  return `own.${id}`
}

function ownEntry(id: string, type: TelemetryValueType): TelemetryCatalogEntry {
  const name = ownBinding(id)
  return {
    name,
    wireId: id,
    type,
    unit: type === 'boolean' ? 'boolean' : 'source',
    category: OWN_FIELD_CATEGORY,
    categoryLabel: t('ownFields.category'),
    rate: 'normal',
    availability: 'optional',
    title: name,
    description: ''
  }
}

const OWN_ENTRIES = Object.entries(OWN_FIELD_TYPES).flatMap(([letter, type]) =>
  [...OWN_FIELD_MARKS].map((mark) => ownEntry(`${letter}${mark}`, type))
)

export const TELEMETRY_FIELDS: readonly TelemetryCatalogEntry[] = [
  ...TELEMETRY_CATALOG,
  ...OWN_ENTRIES
]

const BY_NAME = new Map(TELEMETRY_FIELDS.map((entry) => [entry.name, entry]))
const BY_WIRE_ID = new Map(TELEMETRY_FIELDS.map((entry) => [entry.wireId, entry]))

export function fieldOfName(name: string | undefined): TelemetryCatalogEntry | undefined {
  return name === undefined ? undefined : BY_NAME.get(name)
}

export function fieldOfWireId(wireId: string): TelemetryCatalogEntry | undefined {
  return BY_WIRE_ID.get(wireId)
}
