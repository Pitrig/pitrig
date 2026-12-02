import { TELEMETRY_CATALOG, TELEMETRY_GAMES, type TelemetryCatalogEntry } from '@shared/telemetry-catalog'

const TELEMETRY_REFERENCE: readonly TelemetryCatalogEntry[] = TELEMETRY_CATALOG

export function searchTelemetryReference(query: string): readonly TelemetryCatalogEntry[] {
  const needle = query.trim().toLowerCase()
  if (needle.length === 0) return TELEMETRY_REFERENCE
  return TELEMETRY_REFERENCE.filter((entry) =>
    [
      entry.name,
      entry.unit,
      entry.categoryLabel,
      entry.description,
      ...(entry.games ?? []).map((game) => TELEMETRY_GAMES[game])
    ].some((field) => field.toLowerCase().includes(needle))
  )
}
