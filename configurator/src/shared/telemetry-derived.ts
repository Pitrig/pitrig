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

function withBit(bits: string, bit: number, text: string): string {
  return String(Number(bits) | (text === '1' ? 2 ** (bit - 1) : 0))
}

function withColumn(row: string, column: number, text: string): string {
  const columns = row.split(SEPARATOR)
  while (columns.length <= column) columns.push('')
  columns[column] = text
  return columns.join(SEPARATOR)
}

export function sourceTexts(texts: ReadonlyMap<string, string>): Map<string, string> {
  const sources = new Map<string, string>()
  for (const [name, text] of texts) {
    const rule = derivedEntryOf(name)?.derived
    if (!rule) continue
    const before = sources.get(rule.from) ?? texts.get(rule.from) ?? ''
    sources.set(
      rule.from,
      rule.bit === undefined
        ? withColumn(before, rule.column ?? 0, text)
        : withBit(before, rule.bit, text)
    )
  }
  return sources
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
