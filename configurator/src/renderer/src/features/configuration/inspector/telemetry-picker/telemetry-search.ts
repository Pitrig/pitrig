import { TELEMETRY_CATALOG, type TelemetryCatalogEntry, type TelemetryGame } from '@shared/telemetry-catalog'
import { OWN_FIELD_CATEGORY } from '@shared/telemetry-fields'
import {
  searchable,
  telemetryCategory,
  telemetryDescription,
  telemetryTitle
} from '@shared/telemetry-text'
import { UI_LANGUAGE } from '@shared/ui-text'

export interface CatalogGroup {
  key: string
  label: string
  entries: TelemetryCatalogEntry[]
}

type CatalogCategory = TelemetryCatalogEntry['category']

export interface CatalogFilter {
  category?: CatalogCategory
  game?: TelemetryGame
}

const CATALOG: readonly TelemetryCatalogEntry[] = TELEMETRY_CATALOG

const CONJUNCTION = /(?: (?:and|та|і|й|und|y|i)|와|과) /

export const CATALOG_CATEGORIES: readonly { id: CatalogCategory; label: string; title: string }[] = [
  ...new Map(CATALOG.map((entry) => [entry.category, telemetryCategory(entry)]))
].map(([id, title]) => ({ id, title, label: title.split(CONJUNCTION)[0] ?? title }))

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

function haystackOf(entry: TelemetryCatalogEntry): string {
  return searchable([
    entry.name,
    entry.name.replace(/[._]/g, ' '),
    entry.categoryLabel,
    entry.title,
    entry.description,
    telemetryCategory(entry),
    telemetryTitle(entry),
    telemetryDescription(entry)
  ].join(' '))
}

const HAYSTACKS = new Map(CATALOG.map((entry) => [entry.name, haystackOf(entry)]))

export function optionId(listId: string, name: string): string {
  return `${listId}-${name}`
}

export function searchCatalog(
  query: string,
  { category, game }: CatalogFilter = {},
  own: readonly TelemetryCatalogEntry[] = []
): readonly TelemetryCatalogEntry[] {
  const words = searchable(query).split(/\s+/).filter((word) => word !== '')
  return [...own, ...CATALOG].filter((entry) => {
    if (category && entry.category !== category) return false
    if (game && entry.games && !entry.games.includes(game)) return false
    const haystack = HAYSTACKS.get(entry.name) ?? haystackOf(entry)
    return words.every((word) => haystack.includes(word))
  })
}

const COLLATOR = new Intl.Collator(UI_LANGUAGE, { numeric: true })
const MINIMUM_TOPIC_SIZE = 3

function byTitle(left: TelemetryCatalogEntry, right: TelemetryCatalogEntry): number {
  return COLLATOR.compare(telemetryTitle(left), telemetryTitle(right))
}

function topicOf(title: string): string {
  return (title.split(/[,:·]/)[0] ?? title).replace(/(?: row)? \d.*$/, '').trim()
}

function groupBy(
  entries: readonly TelemetryCatalogEntry[],
  keyOf: (entry: TelemetryCatalogEntry) => string,
  labelOf: (entry: TelemetryCatalogEntry) => string
): CatalogGroup[] {
  const groups = new Map<string, CatalogGroup>()
  for (const entry of entries) {
    const key = keyOf(entry)
    const group = groups.get(key) ?? { key, label: labelOf(entry), entries: [] }
    group.entries.push(entry)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export function groupCatalog(
  entries: readonly TelemetryCatalogEntry[],
  category: CatalogCategory | undefined
): CatalogGroup[] {
  if (category === undefined || category === OWN_FIELD_CATEGORY) {
    return groupBy(entries, ({ category }) => category, telemetryCategory).map(({ entries: members, ...group }) => ({
      ...group,
      entries: [...members].sort(byTitle)
    }))
  }
  const topics = groupBy(
    [...entries].sort(byTitle),
    ({ title }) => topicOf(title),
    (entry) => topicOf(telemetryTitle(entry))
  )
  const large = topics
    .filter(({ entries: members }) => members.length >= MINIMUM_TOPIC_SIZE)
    .sort((left, right) => COLLATOR.compare(left.label, right.label))
  const rest = topics.filter((topic) => !large.includes(topic)).flatMap(({ entries: members }) => members)
  const first = rest[0]
  return first ? [{ key: first.category, label: telemetryCategory(first), entries: rest }, ...large] : large
}
