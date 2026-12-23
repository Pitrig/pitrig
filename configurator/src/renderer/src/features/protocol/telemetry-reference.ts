import { TELEMETRY_CATALOG, TELEMETRY_GAMES, type TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { searchable, telemetryCategory, telemetryDescription } from '@shared/telemetry-text'

const TELEMETRY_REFERENCE: readonly TelemetryCatalogEntry[] = TELEMETRY_CATALOG

export function searchTelemetryReference(query: string): readonly TelemetryCatalogEntry[] {
  const needle = searchable(query.trim())
  if (needle.length === 0) return TELEMETRY_REFERENCE
  return TELEMETRY_REFERENCE.filter((entry) =>
    [
      entry.name,
      entry.unit,
      entry.categoryLabel,
      entry.description,
      telemetryCategory(entry),
      telemetryDescription(entry),
      ...(entry.games ?? []).map((game) => TELEMETRY_GAMES[game])
    ].some((field) => searchable(field).includes(needle))
  )
}
