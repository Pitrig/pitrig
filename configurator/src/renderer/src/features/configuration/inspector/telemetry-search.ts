import { TELEMETRY_CATALOG, type TelemetryCatalogEntry } from '@shared/telemetry-catalog'

export interface CatalogGroup {
  label: string
  entries: TelemetryCatalogEntry[]
}

const FIRST_SENTENCE = /^(.*?)(?:\.\s|\.$|$)/s

export function humanLabel(entry: TelemetryCatalogEntry): string {
  const sentence = FIRST_SENTENCE.exec(entry.description)?.[1]?.trim() ?? ''
  return sentence === '' ? entry.name : sentence
}

const HAYSTACKS = new Map<string, string>(
  TELEMETRY_CATALOG.map((entry) => [
    entry.name,
    `${entry.name} ${entry.name.replace(/[._]/g, ' ')} ${entry.categoryLabel} ${entry.description}`.toLowerCase()
  ])
)

export function optionId(listId: string, name: string): string {
  return `${listId}-${name}`
}

export function searchCatalog(query: string): readonly TelemetryCatalogEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word !== '')
  if (words.length === 0) return TELEMETRY_CATALOG
  return TELEMETRY_CATALOG.filter((entry) => {
    const haystack = HAYSTACKS.get(entry.name) ?? ''
    return words.every((word) => haystack.includes(word))
  })
}

export function groupByCategory(entries: readonly TelemetryCatalogEntry[]): CatalogGroup[] {
  const groups = new Map<string, CatalogGroup>()
  for (const entry of entries) {
    const group = groups.get(entry.categoryLabel) ?? { label: entry.categoryLabel, entries: [] }
    group.entries.push(entry)
    groups.set(entry.categoryLabel, group)
  }
  return [...groups.values()]
}
