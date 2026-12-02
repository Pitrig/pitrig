import type { ConfigurationDocumentId } from './configuration-schema'
import {
  TELEMETRY_CATALOG,
  TELEMETRY_QUANTITIES,
  type TelemetryCatalogEntry
} from './telemetry-catalog'

type Rename = (value: string) => string
type JsonObject = Record<string, unknown>

export interface BoardFieldEntry {
  wire: string
  type: TelemetryCatalogEntry['type']
  derived?: 'bit' | 'column'
  argument?: number
  source?: string
  binding: string
}

const BY_NAME: ReadonlyMap<string, TelemetryCatalogEntry> = new Map(
  TELEMETRY_CATALOG.map((entry) => [entry.name, entry])
)
const BY_WIRE: ReadonlyMap<string, TelemetryCatalogEntry> = new Map(
  TELEMETRY_CATALOG.map((entry) => [entry.wireId, entry])
)
const QUANTITY_OF_FIELD: ReadonlyMap<string, (typeof TELEMETRY_QUANTITIES)[string]> = new Map(
  Object.values(TELEMETRY_QUANTITIES).map((quantity) => [quantity.field, quantity])
)

const TRACK_MAP_FIELDS = TELEMETRY_CATALOG.filter(
  (entry) => 'system' in entry && entry.name.startsWith('track.map.')
).map((entry) => entry.name)
const CONTROL_FIELDS = ['input.buttons', 'input.switch', 'session.time_elapsed']
const LAP_TIMER_FIELD = 'session.lap.current_time'
const DERIVED_KEYS = ['fields', 'units'] as const

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function renameText(holder: JsonObject, key: string, rename: Rename, used: Set<string>): void {
  const value = holder[key]
  if (typeof value !== 'string' || value === '') return
  used.add(value)
  holder[key] = rename(value)
}

interface Uses {
  readonly names: Set<string>
  readonly units: Set<string>
  trackMap: boolean
  lapTimer: boolean
}

function usesOf(): Uses {
  return { names: new Set(), units: new Set(), trackMap: false, lapTimer: false }
}

function walk(node: unknown, rename: Rename, uses: Uses): void {
  if (Array.isArray(node)) {
    for (const item of node) walk(item, rename, uses)
    return
  }
  if (!isObject(node)) return
  if (node.type === 'track_map') uses.trackMap = true
  if (node.type === 'lap_timer') uses.lapTimer = true
  renameText(node, 'binding', rename, uses.names)
  if (isObject(node.transform)) {
    const unit = node.transform.unit
    renameText(node.transform, 'unit', rename, uses.units)
    if (typeof unit === 'string' && unit !== '') uses.names.add(unit)
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'binding' || key === 'labels' || (DERIVED_KEYS as readonly string[]).includes(key)) continue
    walk(value, rename, uses)
  }
}

function holderOf(value: JsonObject, document: ConfigurationDocumentId): JsonObject | undefined {
  if (document === 'protocol') return undefined
  if (document === 'modules') return value
  return isObject(value.dashboard) ? value.dashboard : undefined
}

function entryFor(entry: TelemetryCatalogEntry): BoardFieldEntry {
  const field: BoardFieldEntry = {
    wire: entry.wireId,
    type: entry.type,
    binding: entry.releasedAs ?? entry.name
  }
  if (!entry.derived) return field
  const source = BY_NAME.get(entry.derived.from)
  return {
    ...field,
    derived: entry.derived.bit !== undefined ? 'bit' : 'column',
    argument: entry.derived.bit ?? entry.derived.column ?? 0,
    source: source?.wireId ?? ''
  }
}

function byWire<T extends { wire?: string; field?: string }>(left: T, right: T): number {
  const a = left.wire ?? left.field ?? ''
  const b = right.wire ?? right.field ?? ''
  return a < b ? -1 : a > b ? 1 : 0
}

function entriesFor(names: ReadonlySet<string>): TelemetryCatalogEntry[] {
  const entries = new Map<string, TelemetryCatalogEntry>()
  const add = (name: string): void => {
    const entry = BY_NAME.get(name)
    if (!entry || entries.has(name)) return
    entries.set(name, entry)
    if (entry.derived) add(entry.derived.from)
  }
  for (const name of names) add(name)
  return [...entries.values()]
}

function renameLabelSets(holder: JsonObject, rename: Rename, used: Set<string>): void {
  if (!Array.isArray(holder.labels)) return
  for (const set of holder.labels) {
    if (isObject(set)) renameText(set, 'field', rename, used)
  }
}

function unitSetsFor(units: ReadonlySet<string>): JsonObject[] {
  return [...units]
    .flatMap((name) => {
      const quantity = QUANTITY_OF_FIELD.get(name)
      const entry = BY_NAME.get(name)
      return quantity && entry ? [{ field: entry.wireId, choices: quantity.choices }] : []
    })
    .sort(byWire)
}

function toWire(name: string): string {
  const entry = BY_NAME.get(name)
  if (!entry) throw new Error(`The field ${name} is not in this configurator's telemetry catalog.`)
  return entry.wireId
}

export function toBoardDocument(json: string, document: ConfigurationDocumentId): string {
  const value = JSON.parse(json) as JsonObject
  const holder = holderOf(value, document)
  if (!holder) return json
  const uses = usesOf()
  for (const key of DERIVED_KEYS) delete holder[key]
  walk(document === 'modules' ? holder.hardware : holder, toWire, uses)
  renameLabelSets(holder, toWire, uses.names)
  if (uses.trackMap) TRACK_MAP_FIELDS.forEach((name) => uses.names.add(name))
  if (uses.lapTimer) uses.names.add(LAP_TIMER_FIELD)
  if (document === 'dashboard' && isObject(holder.controls)) {
    CONTROL_FIELDS.forEach((name) => uses.names.add(name))
  }
  const table = entriesFor(uses.names).map(entryFor).sort(byWire)
  if (table.length > 0) holder.fields = table
  const units = document === 'dashboard' ? unitSetsFor(uses.units) : []
  if (units.length > 0) holder.units = units
  return JSON.stringify(value)
}

export function boardFormNames(holder: JsonObject): ReadonlyMap<string, string> | undefined {
  if (!Array.isArray(holder.fields)) return undefined
  const names = new Map<string, string>()
  for (const field of holder.fields) {
    if (!isObject(field) || typeof field.wire !== 'string') continue
    const known = BY_WIRE.get(field.wire)?.name
    names.set(field.wire, known ?? (typeof field.binding === 'string' ? field.binding : field.wire))
  }
  return names
}

export function fromBoardDocument(json: string): string {
  const value = JSON.parse(json) as unknown
  if (!isObject(value)) return json
  let changed = false
  for (const document of ['dashboard', 'modules'] as const) {
    const holder = holderOf(value, document)
    if (!holder) continue
    const names = boardFormNames(holder)
    if (!names) continue
    const toName: Rename = (wire) => names.get(wire) ?? BY_WIRE.get(wire)?.name ?? wire
    walk(document === 'modules' ? holder.hardware : holder, toName, usesOf())
    renameLabelSets(holder, toName, new Set())
    for (const key of DERIVED_KEYS) delete holder[key]
    changed = true
  }
  return changed ? JSON.stringify(value) : json
}
