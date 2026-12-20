import { withLabelSets } from './value-labels'
import {
  SOURCE_KEYS,
  arrayOf,
  convertOwned,
  isObject,
  isRanged,
  retireSource,
  type Conversion,
  type JsonObject,
  type SourceKey
} from './telemetry-conversion-rules'

export interface TelemetryConversionReport {
  removed: string[]
  review: string[]
}

const STANDARD_GRAVITY = 9.80665
const SCALED_TEXT_DECIMALS = 2
const WHEELS = ['front_left', 'front_right', 'rear_left', 'rear_right'] as const

const RETIRED = [
  'engine.power',
  'engine.damage',
  'transmission.shifting',
  'transmission.damage',
  'session.name',
  'session.phase',
  'vehicle.aids.stability_control',
  'vehicle.push_to_pass.available',
  'vehicle.horn',
  'vehicle.speed_limiter',
  'vehicle.damage.suspension',
  'vehicle.damage.transmission',
  'session.virtual_safety_car',
  'session.penalty.message',
  ...WHEELS.flatMap((wheel) => [
    `tyre.${wheel}.flat_spot`,
    `brake.${wheel}.wear`,
    `brake.${wheel}.abs_active`
  ])
]

const CONVERSIONS: ReadonlyMap<string, Conversion> = new Map<string, Conversion>([
  ['track.position_percent', { kind: 'rename', to: 'track.position' }],
  ['vehicle.pit_limiter.enabled', { kind: 'rename', to: 'vehicle.pit_limiter' }],
  ['transmission.gear', { kind: 'rename', to: 'transmission.gear_number', words: true }],
  ['session.lap.delta', { kind: 'rename', to: 'session.lap.delta_best' }],
  ['vehicle.headlights', { kind: 'rename', to: 'vehicle.lights.beam', words: true }],
  ['vehicle.wipers', { kind: 'rename', to: 'vehicle.wiper_level', words: true }],
  ['session.flag.current', { kind: 'rename', to: 'session.flag.primary', words: true }],
  ['environment.forecast', { kind: 'rename', to: 'environment.weather_code_10', words: true }],
  ['environment.forecast_30', { kind: 'rename', to: 'environment.weather_code_30', words: true }],
  ['engine.redline_reached', { kind: 'threshold', to: 'engine.shift_percent', at: 100 }],
  ['session.lap.invalid', { kind: 'invert', to: 'session.lap.valid' }],
  ...WHEELS.map((wheel): [string, Conversion] => [
    `tyre.${wheel}.surface_temperature`,
    { kind: 'rename', to: `tyre.${wheel}.temperature_surface` }
  ]),
  ...(['longitudinal', 'lateral', 'vertical'] as const).map(
    (axis): [string, Conversion] => [
      `motion.acceleration_${axis}`,
      { kind: 'scale', to: `motion.g_force_${axis}`, factor: 1 / STANDARD_GRAVITY }
    ]
  ),
  ...RETIRED.map((name): [string, Conversion] => [name, { kind: 'retire' }])
])

const SHOWN_AS: ReadonlyMap<string, JsonObject> = new Map<string, JsonObject>([
  ['environment.time_of_day', { type: 'time', format: 'hours_minutes_ms' }]
])

export function convertedFieldName(name: string): string | undefined {
  const conversion = CONVERSIONS.get(name)
  return conversion && conversion.kind !== 'retire' ? conversion.to : undefined
}

class Converter {
  readonly doomed = new WeakSet<object>()
  readonly removed = new Set<string>()
  readonly review = new Set<string>()
  readonly labelled = new Set<string>()
  readonly numbered = new Set<string>()

  visit(node: unknown): void {
    if (Array.isArray(node)) {
      node.forEach((item) => this.visit(item))
      return
    }
    if (!isObject(node)) return
    for (const key of SOURCE_KEYS) this.source(node, key)
    for (const text of arrayOf(node.sources)) this.text(text)
    for (const row of arrayOf(node.rows)) this.text(row)
    if (isObject(node.title) && isObject(node.title.source)) this.caption(node.title)
    for (const value of Object.values(node)) this.visit(value)
  }

  private source(node: JsonObject, key: SourceKey): void {
    const holder = node[key]
    if (!isObject(holder) || typeof holder.binding !== 'string') return
    const name = holder.binding
    const conversion = CONVERSIONS.get(name)
    if (!conversion) return
    if (conversion.kind === 'retire') {
      this.removed.add(name)
      retireSource(node, key, this.doomed)
      return
    }
    holder.binding = conversion.to
    convertOwned(node, key, conversion)
    const shows = node.type === 'text' && key === 'source'
    if (shows) this.shown(conversion)
    if (this.changesMeaning(node, key, conversion, shows)) this.review.add(name)
  }

  private changesMeaning(node: JsonObject, key: SourceKey, conversion: Conversion, shows: boolean): boolean {
    if (conversion.kind === 'rename') return conversion.words === true && hasRules(node, key)
    if (conversion.kind === 'invert') return shows || isRanged(node, key)
    return shows
  }

  private shown(conversion: Conversion): void {
    if (conversion.kind === 'rename' && conversion.words) this.labelled.add(conversion.to)
  }

  private caption(title: JsonObject): void {
    const source = title.source as JsonObject
    const name = source.binding
    if (typeof name !== 'string') return
    const conversion = CONVERSIONS.get(name)
    if (!conversion) return
    if (conversion.kind === 'retire') {
      this.removed.add(name)
      delete title.source
      return
    }
    source.binding = conversion.to
    if (conversion.kind !== 'rename' || conversion.words) this.review.add(name)
  }

  private text(source: JsonObject): void {
    const name = source.binding
    if (typeof name !== 'string') return
    if (isObject(source.transform) && source.transform.type === 'number') this.numbered.add(name)
    const shownAs = SHOWN_AS.get(name)
    if (shownAs && !isObject(source.transform)) source.transform = { ...shownAs }
    const conversion = CONVERSIONS.get(name)
    if (!conversion) return
    if (conversion.kind === 'retire') {
      this.removed.add(name)
      this.doomed.add(source)
      return
    }
    source.binding = conversion.to
    this.shown(conversion)
    if (conversion.kind === 'scale') this.scaleText(source, conversion.factor, name)
    if (conversion.kind === 'threshold' || conversion.kind === 'invert') this.review.add(name)
  }

  private scaleText(source: JsonObject, factor: number, name: string): void {
    const transform = isObject(source.transform) ? source.transform : undefined
    if (transform && transform.type === 'number') {
      const scale = typeof transform.scale === 'number' ? transform.scale : 1
      transform.scale = scale / factor
      return
    }
    if (transform) {
      this.review.add(name)
      return
    }
    source.transform = { type: 'number', decimals: SCALED_TEXT_DECIMALS, scale: 1 / factor }
  }

  prune(node: unknown): void {
    if (Array.isArray(node)) {
      node.forEach((item) => this.prune(item))
      return
    }
    if (!isObject(node)) return
    for (const [key, value] of Object.entries(node)) {
      this.prune(value)
      if (!Array.isArray(value)) continue
      const kept = value.filter((item) => !(isObject(item) && this.doomed.has(item)))
      if (kept.length === value.length) continue
      node[key] = kept
      if (key === 'sources' && kept.length === 0) this.doomed.add(node)
    }
  }
}

function hasRules(node: JsonObject, key: SourceKey): boolean {
  const rules = key === 'condition_source' ? [node.conditions, node.color_rules] : [node.conditions]
  return rules.some((list) => Array.isArray(list) && list.length > 0)
}

function addLabelSets(holder: JsonObject, converter: Converter): void {
  if (converter.labelled.size === 0) return
  holder.labels = withLabelSets(arrayOf(holder.labels), converter.labelled)
}

function convertPart(part: unknown, holder: JsonObject, report: TelemetryConversionReport): void {
  const converter = new Converter()
  converter.visit(part)
  converter.prune(part)
  addLabelSets(holder, converter)
  for (const field of converter.labelled) {
    if (!converter.numbered.has(field)) continue
    const original = [...CONVERSIONS].find(([, conversion]) => 'to' in conversion && conversion.to === field)
    if (original) converter.review.add(original[0])
  }
  report.removed.push(...converter.removed)
  report.review.push(...converter.review)
}

export function convertTelemetryNames(document: unknown): TelemetryConversionReport {
  const report: TelemetryConversionReport = { removed: [], review: [] }
  if (!isObject(document)) return report
  if (isObject(document.dashboard)) convertPart(document.dashboard, document.dashboard, report)
  if (Array.isArray(document.hardware)) convertPart(document.hardware, document, report)
  report.removed = [...new Set(report.removed)].sort()
  report.review = [...new Set(report.review)].sort()
  return report
}
