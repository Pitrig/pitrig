import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPOSITORY } from './previous-release.js'

const contract = (path) => JSON.parse(readFileSync(join(REPOSITORY, path), 'utf8'))
const SCHEMA = contract('configuration/configuration_schema.json')
const CATALOG = contract('telemetry/telemetry_catalog.json')
const ROOT = 'ApplicationConfiguration'
const IDENTITY = 'BoardConfiguration.board'
const DERIVED = new Set([
  'ApplicationConfiguration.fields',
  'DashboardConfiguration.fields',
  'DashboardConfiguration.units',
  'HardwareDeviceConfiguration.more_effects',
  'ControlsConfiguration.more_bindings'
])
const PER_BOARD = new Set([
  'HardwareDeviceConfiguration.pin',
  'TelemetryTransportConfiguration.id',
  'UartTelemetryConfiguration.port',
  'UartTelemetryConfiguration.tx_pin',
  'UartTelemetryConfiguration.rx_pin',
  'InputSource.id',
  'WidgetPlacement.x',
  'WidgetPlacement.y',
  'WidgetPlacement.width',
  'WidgetPlacement.height'
])
const INTEGERS = {
  uint8: [0, 255],
  uint16: [0, 65535],
  uint32: [0, 4294967295],
  int16: [-32768, 32767],
  int32: [-2147483648, 2147483647],
  int: [-2147483648, 2147483647]
}
const REAL_MAGNITUDE = 1e9
const LARGEST_FILL = 256
const COLORS = [
  ['short', '#ABC'],
  ['lower case', '#aabbcc'],
  ['with alpha', '#AABBCCDD'],
  ['without hash', 'AABBCC'],
  ['not hexadecimal', '#GGHHII'],
  ['empty', ''],
  ['number', 16777215]
]
const AXES = { x: 'width', width: 'width', left: 'width', right: 'width', y: 'height', height: 'height', top: 'height', bottom: 'height' }
const GEOMETRY = new Set(['WidgetPlacement', 'WidgetInsets'])
const BINDING = 'kValueBindingCapacity'

const BINDINGS = []
for (const field of CATALOG.fields) {
  if (!BINDINGS.some(([type]) => type === field.type)) BINDINGS.push([field.type, field.name])
}

export const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const limit = (value) => (typeof value === 'string' ? SCHEMA.limits[value].value : value)

function* fieldsOf(struct, holder, path, owner, within) {
  for (const field of SCHEMA.structs[struct].fields) {
    if (field.serialized === false) continue
    if (field.flatten) {
      yield* fieldsOf(field.struct, holder, path, owner, within)
      continue
    }
    if (field.kind === 'external' && field.inline) {
      for (const key of SCHEMA.external_types[field.external].keys) yield { owner, within, struct, field: { kind: 'opaque' }, key, holder, path }
      continue
    }
    const key = field.json ?? field.name
    if (DERIVED.has(`${struct}.${key}`)) continue
    yield { owner, within, struct, field, key, holder, path }
    const value = holder[key]
    if (field.kind === 'struct' && isObject(value)) yield* fieldsOf(field.struct, value, [...path, key], owner, within)
    if (field.kind === 'external' && isObject(value)) {
      for (const inner of SCHEMA.external_types[field.external].keys) {
        yield { owner, within, struct: field.external, field: { kind: 'opaque' }, key: inner, holder: value, path: [...path, key] }
      }
    }
    if (field.kind !== 'array' || !Array.isArray(value)) continue
    for (const [index, element] of value.entries()) {
      const inner = field.json_variants ? field.json_variants[element?.type] : field.struct
      if (!inner || !isObject(element)) continue
      const named = typeof element.type === 'string' ? `${inner}:${element.type}` : owner
      yield* fieldsOf(inner, element, [...path, key, index], named, struct)
    }
  }
}

function sweptFrom(struct, names, visited) {
  if (visited.has(struct)) return
  visited.add(struct)
  for (const field of SCHEMA.structs[struct].fields) {
    if (field.serialized === false) continue
    if (field.flatten) {
      sweptFrom(field.struct, names, visited)
      continue
    }
    const keys = field.kind === 'external' && field.inline ? SCHEMA.external_types[field.external].keys : [field.json ?? field.name]
    if (DERIVED.has(`${struct}.${keys[0]}`)) continue
    keys.forEach((key) => names.add(`${struct}.${key}`))
    if (field.kind === 'external' && !field.inline) SCHEMA.external_types[field.external].keys.forEach((key) => names.add(`${field.external}.${key}`))
    const inner = field.json_variants ? Object.values(field.json_variants) : field.struct ? [field.struct] : []
    for (const next of inner) sweptFrom(next, names, visited)
  }
}

export function sweptFields() {
  const names = new Set()
  sweptFrom(ROOT, names, new Set())
  names.delete(IDENTITY)
  return names
}

export const REFERENCE_KEYS = new Set(
  Object.values(SCHEMA.structs)
    .flatMap((struct) => struct.fields)
    .filter((field) => field.kind === 'text' && String(field.capacity).endsWith('IdCapacity') && (field.json ?? field.name) !== 'id')
    .map((field) => field.json ?? field.name)
)

export const bySize = (a, b) => a.size - b.size || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)

function integerValues(field, edge) {
  const [lowest, highest] = INTEGERS[field.kind]
  const low = field.minimum === undefined ? lowest : limit(field.minimum)
  const high = field.maximum === undefined ? highest : limit(field.maximum)
  const values = [
    ['lowest', low],
    ['below lowest', low - 1],
    ['highest', high],
    ['above highest', high + 1],
    ['fraction', low + 0.5],
    ['text', String(low)]
  ]
  if (low < 0) values.push(['zero', 0], ['minus one', -1])
  if (edge !== undefined) values.push(['display edge', edge], ['past display edge', edge + 1])
  return values
}

function realValues(field) {
  const values = [['fraction', 0.25], ['text', '1']]
  if (field.minimum === undefined) values.push(['minus a billion', -REAL_MAGNITUDE], ['past minus a billion', -2 * REAL_MAGNITUDE])
  else values.push(['lowest', limit(field.minimum)], ['below lowest', limit(field.minimum) - 0.5])
  if (field.maximum === undefined) values.push(['a billion', REAL_MAGNITUDE], ['past a billion', 2 * REAL_MAGNITUDE])
  else values.push(['highest', limit(field.maximum)], ['above highest', limit(field.maximum) + 0.5])
  return values
}

function textValues(field) {
  if (field.capacity === BINDING) return [['empty', ''], ...BINDINGS.map(([type, name]) => [`a ${type} field`, name])]
  const values = [['empty', ''], ['number', 5]]
  if (field.capacity === undefined) return values
  const capacity = limit(field.capacity)
  return [
    ...values,
    ['longest', 'x'.repeat(capacity - 1)],
    ['too long', 'x'.repeat(capacity)],
    ['too many bytes', 'é'.repeat(Math.ceil(capacity / 2))]
  ]
}

function scalarValues(entry, current, profile) {
  const { field, struct, key } = entry
  if (field.kind in INTEGERS) {
    const axis = GEOMETRY.has(struct) ? AXES[key] : undefined
    return integerValues(field, axis && profile.display ? profile.display[axis] : undefined)
  }
  if (field.kind === 'float') return realValues(field)
  if (field.kind === 'text') return textValues(field)
  if (field.kind === 'bool') return [['true', true], ['false', false], ['number', 1], ['text', 'true']]
  if (field.kind === 'color') return COLORS
  if (field.kind === 'optional_color') return [...COLORS, ['null', null]]
  if (field.kind === 'opaque') return [['unknown', 'zz_unknown'], ['number', 1]]
  if (field.kind !== 'enum') return []
  const named = SCHEMA.enums[field.enum].json_values.map((value) => [value, value])
  return [...named, ['unknown', 'zz_unknown'], ['number', 1]].filter(([, value]) => value !== current)
}

function freshIds(value, next, parent) {
  if (Array.isArray(value)) value.forEach((item) => freshIds(item, next, parent))
  if (!isObject(value)) return value
  if (typeof value.id === 'string' && parent !== 'sources') value.id = next()
  for (const [key, inner] of Object.entries(value)) if (key !== 'id') freshIds(inner, next, key)
  return value
}

function filled(list, count, key) {
  const size = (item) => JSON.stringify(item).length
  const smallest = list.reduce((best, item) => (size(item) < size(best) ? item : best))
  const result = [...list]
  let serial = 0
  while (result.length < count) result.push(freshIds(structuredClone(smallest), () => `z${serial++}`, key))
  return result
}

function arrayChanges(field, key, value) {
  if (!Array.isArray(value) || value.length === 0) return []
  const changes = [['empty', (holder) => (holder[key] = [])]]
  const capacity = limit(field.capacity)
  if (capacity > value.length && capacity <= LARGEST_FILL) {
    changes.push(['at capacity', (holder) => (holder[key] = filled(holder[key], capacity, key))])
  }
  if (capacity < LARGEST_FILL) {
    changes.push(['past capacity', (holder) => (holder[key] = filled(holder[key], capacity + 1, key))])
  }
  if (isObject(value[0]) && typeof value[0].id === 'string') {
    changes.push([
      'duplicate id',
      (holder) => {
        const list = holder[key]
        if (list.length > 1) list[1].id = list[0].id
        else list.push(structuredClone(list[0]))
      }
    ])
  }
  return changes
}

function changesOf(entry, profile) {
  const { field, key, holder } = entry
  const value = holder[key]
  const changes = value === undefined ? [] : [['removed', (target) => delete target[key]]]
  if (field.kind === 'array') return [...changes, ...arrayChanges(field, key, value)]
  if (field.kind === 'struct' || field.kind === 'external') return changes
  for (const [label, next] of scalarValues(entry, value, profile)) {
    changes.push([label, (target) => (target[key] = structuredClone(next))])
  }
  return changes
}

function part(base, name, dashboard) {
  const configuration = { ...base.configuration, dashboard }
  delete dashboard.controls
  return { name: `${base.name} ${name}`, configuration, size: JSON.stringify(configuration).length, part: true }
}

export function singleWidgetBases(bases) {
  const smaller = []
  for (const base of bases) {
    const dashboard = base.configuration.dashboard
    for (const [screenIndex, screen] of (dashboard?.screens ?? []).entries()) {
      for (const [widgetIndex, widget] of (screen.widgets ?? []).entries()) {
        const alone = { ...dashboard, screens: [{ ...screen, widgets: [widget] }] }
        delete alone.shared_layers
        smaller.push(part(base, `screen ${screenIndex + 1} widget ${widgetIndex + 1}`, alone))
      }
    }
    const empty = (dashboard?.screens ?? []).map((screen) => ({ ...screen, widgets: [] }))
    for (const [layerIndex, layer] of (dashboard?.shared_layers ?? []).entries()) {
      for (const [widgetIndex, widget] of (layer.widgets ?? []).entries()) {
        const alone = { ...dashboard, screens: empty, shared_layers: [{ ...layer, widgets: [widget] }] }
        smaller.push(part(base, `layer ${layerIndex + 1} widget ${widgetIndex + 1}`, alone))
      }
    }
  }
  return smaller
}

export function* mutations(bases, profiles) {
  const seen = new Set()
  for (const base of [...bases].sort(bySize)) {
    const board = base.configuration.board
    for (const entry of fieldsOf(ROOT, base.configuration, [], 'root', '')) {
      const name = `${entry.struct}.${entry.key}`
      if (name === IDENTITY) continue
      for (const [label, change] of changesOf(entry, profiles[board])) {
        const whole = entry.key === 'id' && !base.part
        const seenAs = [PER_BOARD.has(name) ? board : '', entry.owner, entry.within, whole, name, label].join('|')
        if (seen.has(seenAs)) continue
        seen.add(seenAs)
        const configuration = structuredClone(base.configuration)
        change(entry.path.reduce((value, step) => value[step], configuration))
        const rule = `${name} ${label}`
        yield { name: `${base.name} ${[...entry.path, entry.key].join('.')} ${label}`, rule, field: name, board, configuration }
      }
    }
  }
}
