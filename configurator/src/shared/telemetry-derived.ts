import { TELEMETRY_CATALOG, type TelemetryCatalogEntry } from './telemetry-catalog'
import { UNAVAILABLE, parseSourceNumber, type TelemetryValue } from './telemetry-value'

const SEPARATOR = '|'

const ENTRY_OF_NAME = new Map<string, TelemetryCatalogEntry>(
  TELEMETRY_CATALOG.map((entry) => [entry.name, entry])
)

export function sourceNameOf(name: string): string {
  return ENTRY_OF_NAME.get(name)?.derived?.from ?? name
}

export function derivedEntryOf(name: string): TelemetryCatalogEntry | undefined {
  const entry = ENTRY_OF_NAME.get(name)
  return entry?.derived ? entry : undefined
}

function sourceText(source: TelemetryValue): string {
  if (source.text !== undefined) return source.text
  return source.number === undefined ? '' : String(source.number)
}

export function deriveValue(entry: TelemetryCatalogEntry, source: TelemetryValue): TelemetryValue {
  const rule = entry.derived
  if (!rule || !source.available) return { ...UNAVAILABLE, type: entry.type }
  if (rule.bit !== undefined) {
    const bits = source.number ?? parseSourceNumber(sourceText(source)) ?? 0
    const set = Math.floor(bits / 2 ** (rule.bit - 1)) % 2 === 1
    return { available: true, type: 'boolean', number: set ? 1 : 0, text: set ? '1' : '0' }
  }
  const column = sourceText(source).split(SEPARATOR)[rule.column ?? 0] ?? ''
  if (column.length === 0) return { ...UNAVAILABLE, type: entry.type }
  if (entry.type === 'text') return { available: true, type: 'text', text: column }
  const number = parseSourceNumber(column)
  return number === undefined
    ? { ...UNAVAILABLE, type: entry.type }
    : { available: true, type: entry.type, number, text: column }
}
