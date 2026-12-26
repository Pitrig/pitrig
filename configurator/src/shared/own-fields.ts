import { withRenamedFields } from './board-form'
import { arrayOf } from './configuration-access'
import { documentOf } from './configuration-documents'
import {
  MAXIMUM_OWN_FIELDS,
  type ApplicationConfiguration,
  type OwnField,
  type WidgetConfiguration
} from './configuration-schema'
import { telemetryBindings } from './telemetry-bindings'
import { OWN_FIELD_MARKS, type TelemetryCatalogEntry } from './telemetry-catalog'
import { OWN_FIELD_CATEGORY, fieldOfName, ownBinding } from './telemetry-fields'
import { telemetryTitle } from './telemetry-text'

export function bindingOf({ id = '' }: OwnField): string {
  return ownBinding(id)
}

export function ownFieldOf(
  fields: readonly OwnField[] | undefined,
  binding: string | undefined
): OwnField | undefined {
  return arrayOf(fields).find((field) => bindingOf(field) === binding)
}

export function fieldTitle(
  binding: string | undefined,
  fields: readonly OwnField[] | undefined
): string | undefined {
  const entry = fieldOfName(binding)
  return ownFieldOf(fields, binding)?.name || (entry && telemetryTitle(entry))
}

export function ownEntries(fields: readonly OwnField[] | undefined): TelemetryCatalogEntry[] {
  return arrayOf(fields).flatMap((field) => {
    const entry = fieldOfName(bindingOf(field))
    if (entry?.category !== OWN_FIELD_CATEGORY) return []
    return [{ ...entry, title: field.name || entry.name, description: field.expression ?? '' }]
  })
}

export function withOwnFields<Configuration extends ApplicationConfiguration>(
  configuration: Configuration,
  fields: readonly OwnField[]
): Configuration {
  const next: ApplicationConfiguration = { ...configuration }
  delete next.own_fields
  if (fields.length > 0) next.own_fields = [...fields]
  return next as Configuration
}

function ownIdsRead(names: readonly string[]): string[] {
  const read = names.flatMap((name) => fieldOfName(name) ?? [])
  return read.filter(({ category }) => category === OWN_FIELD_CATEGORY).map(({ wireId }) => wireId)
}

function textsIn(value: unknown): string[] {
  const texts: string[] = []
  JSON.stringify(value, (_key, entry: unknown) => {
    if (typeof entry === 'string') texts.push(entry)
    return entry
  })
  return texts
}

export function withRenamedReads<Value>(value: Value, names: ReadonlyMap<string, string>): Value {
  if (names.size === 0 || value === undefined) return value
  const renamed = (_key: string, entry: unknown): unknown =>
    typeof entry === 'string' ? (names.get(entry) ?? entry) : entry
  return JSON.parse(JSON.stringify(value), renamed) as Value
}

export function readsIn(value: unknown, binding: string): boolean {
  return textsIn(value).includes(binding)
}

export function withOwnFieldsRead<Configuration extends ApplicationConfiguration>(
  part: Configuration,
  fields: readonly OwnField[] | undefined,
  settings?: unknown
): Configuration {
  const read = new Set(ownIdsRead([...telemetryBindings(part), ...textsIn(settings)]))
  return withOwnFields(part, arrayOf(fields).filter(({ id = '' }) => read.has(id)))
}

export function dashboardPartOf(
  configuration: ApplicationConfiguration,
  settings?: unknown
): ApplicationConfiguration {
  return withOwnFieldsRead(documentOf(configuration, 'dashboard'), configuration.own_fields, settings)
}

export function ownIdsOf(
  fields: readonly OwnField[] | undefined,
  reads: readonly string[]
): Set<string> {
  return new Set([...arrayOf(fields).map(({ id = '' }) => id), ...ownIdsRead(reads)])
}

export function takenOwnIds(
  configuration: ApplicationConfiguration | undefined,
  settings?: unknown
): Set<string> {
  const reads = [...telemetryBindings(configuration), ...textsIn(settings)]
  return ownIdsOf(configuration?.own_fields, reads)
}

export function freeOwnId(letter: string, taken: ReadonlySet<string>): string | undefined {
  return [...OWN_FIELD_MARKS].map((mark) => `${letter}${mark}`).find((id) => !taken.has(id))
}

export function renamedOwnFields(
  before: readonly OwnField[] | undefined,
  after: readonly OwnField[] | undefined
): Map<string, string> {
  const older = arrayOf(before).map(({ id = '' }) => id)
  const newer = arrayOf(after).map(({ id = '' }) => id)
  if (older.length !== newer.length) return new Map()
  const renamed = older.map((id, place) => [id, newer[place] ?? id] as const)
  return new Map(
    renamed
      .filter(([id, next]) => !older.includes(next) && !newer.includes(id))
      .map(([id, next]) => [ownBinding(id), ownBinding(next)])
  )
}

function readsTheSame(left: OwnField, right: OwnField): boolean {
  return (
    left.id?.[0] === right.id?.[0] &&
    (left.source ?? 'property') === (right.source ?? 'property') &&
    left.expression === right.expression
  )
}

export function isSameField(left: OwnField, right: OwnField): boolean {
  return readsTheSame(left, right) && (left.rate ?? 'normal') === (right.rate ?? 'normal')
}

export interface BroughtPart<Part> {
  part: Part
  names: ReadonlyMap<string, string>
}

export function bringOwnFields<Part extends ApplicationConfiguration>(
  draft: ApplicationConfiguration | undefined,
  part: Part,
  { settings, held = takenOwnIds(draft) }: { settings?: unknown; held?: ReadonlySet<string> } = {}
): BroughtPart<Part> | undefined {
  const fields = [...arrayOf(draft?.own_fields)]
  const taken = new Set(held)
  const names = new Map<string, string>()
  const defined = new Set(arrayOf(part.own_fields).map(({ id }) => id))
  for (const field of arrayOf(part.own_fields)) {
    const { id = '' } = field
    const twin = fields.find((own) => own.id === id && readsTheSame(own, field))
      ?? fields.find((own) => readsTheSame(own, field))
    const fresh = taken.has(id) ? freeOwnId(id.slice(0, 1), taken) : id
    const settled = twin?.id ?? fresh
    if (settled === undefined || (!twin && fields.length >= MAXIMUM_OWN_FIELDS)) return undefined
    if (!twin) fields.push({ ...field, id: settled })
    taken.add(settled)
    if (settled !== id) names.set(ownBinding(id), ownBinding(settled))
  }
  for (const id of takenOwnIds(part, settings)) {
    if (defined.has(id) || !fields.some((field) => field.id === id)) continue
    const unread = freeOwnId(id.slice(0, 1), taken)
    if (unread === undefined) return undefined
    taken.add(unread)
    names.set(ownBinding(id), ownBinding(unread))
  }
  return { part: withOwnFields(withRenamedFields(part, names), fields), names }
}

export function widgetsPartOf(
  board: ApplicationConfiguration['board'],
  widgets: WidgetConfiguration[],
  fields: readonly OwnField[] | undefined
): ApplicationConfiguration {
  return withOwnFieldsRead({ board, dashboard: { screens: [{ widgets }] } }, fields)
}
