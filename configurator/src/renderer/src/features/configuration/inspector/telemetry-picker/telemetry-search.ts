import { TELEMETRY_CATALOG, type TelemetryCatalogEntry, type TelemetryGame } from '@shared/telemetry-catalog'

export interface CatalogGroup {
  label: string
  entries: TelemetryCatalogEntry[]
}

export type CatalogCategory = TelemetryCatalogEntry['category']

export interface CatalogFilter {
  category?: CatalogCategory
  game?: TelemetryGame
}

const CATALOG: readonly TelemetryCatalogEntry[] = TELEMETRY_CATALOG

export const CATALOG_CATEGORIES: readonly { id: CatalogCategory; label: string; title: string }[] = [
  ...new Map(CATALOG.map(({ category, categoryLabel }) => [category, categoryLabel]))
].map(([id, title]) => ({ id, title, label: title.split(/ and /)[0] ?? title }))

const UNIT_SYMBOLS: Readonly<Record<string, string>> = {
  celsius: '°C',
  percent: '%',
  kilopascal: 'kPa',
  liter: 'L',
  degree: '°',
  radian_per_second: 'rad/s',
  newton: 'N',
  newton_meter: 'N·m',
  millimeter: 'mm',
  millimeter_per_second: 'mm/s',
  millisecond: 'ms',
  second: 's',
  rpm: 'rpm',
  g: 'g',
  meter: 'm',
  meter_per_second: 'm/s',
  kilometer_per_hour: 'km/h'
}

export function unitSymbol(entry: TelemetryCatalogEntry): string | undefined {
  return UNIT_SYMBOLS[entry.unit]
}

const HAYSTACKS = new Map<string, string>(
  TELEMETRY_CATALOG.map((entry) => [
    entry.name,
    `${entry.name} ${entry.name.replace(/[._]/g, ' ')} ${entry.categoryLabel} ${entry.title} ${entry.description}`.toLowerCase()
  ])
)

export function optionId(listId: string, name: string): string {
  return `${listId}-${name}`
}

export function searchCatalog(query: string, { category, game }: CatalogFilter = {}): readonly TelemetryCatalogEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word !== '')
  return CATALOG.filter((entry) => {
    if (category && entry.category !== category) return false
    if (game && entry.games && !entry.games.includes(game)) return false
    const haystack = HAYSTACKS.get(entry.name) ?? ''
    return words.every((word) => haystack.includes(word))
  })
}

const COLLATOR = new Intl.Collator('en', { numeric: true })
const MINIMUM_TOPIC_SIZE = 3

function byTitle(left: TelemetryCatalogEntry, right: TelemetryCatalogEntry): number {
  return COLLATOR.compare(left.title, right.title)
}

function topicOf(entry: TelemetryCatalogEntry): string {
  return (entry.title.split(/[,:·]/)[0] ?? entry.title).replace(/(?: row)? \d.*$/, '').trim()
}

function groupBy(
  entries: readonly TelemetryCatalogEntry[],
  labelOf: (entry: TelemetryCatalogEntry) => string
): CatalogGroup[] {
  const groups = new Map<string, CatalogGroup>()
  for (const entry of entries) {
    const label = labelOf(entry)
    const group = groups.get(label) ?? { label, entries: [] }
    group.entries.push(entry)
    groups.set(label, group)
  }
  return [...groups.values()]
}

export function groupCatalog(entries: readonly TelemetryCatalogEntry[], byTopic: boolean): CatalogGroup[] {
  if (!byTopic) {
    return groupBy(entries, ({ categoryLabel }) => categoryLabel).map(({ label, entries: members }) => ({
      label,
      entries: [...members].sort(byTitle)
    }))
  }
  const topics = groupBy([...entries].sort(byTitle), topicOf)
  const large = topics
    .filter(({ entries: members }) => members.length >= MINIMUM_TOPIC_SIZE)
    .sort((left, right) => COLLATOR.compare(left.label, right.label))
  const rest = topics.filter((topic) => !large.includes(topic)).flatMap(({ entries: members }) => members)
  const first = rest[0]
  return first ? [{ label: first.categoryLabel, entries: rest }, ...large] : large
}
