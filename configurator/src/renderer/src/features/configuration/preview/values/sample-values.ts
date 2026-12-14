import { deviceFloat } from '@shared/contract-number'
import { TELEMETRY_CATALOG, type TelemetryCatalogEntry } from '@shared/telemetry-catalog'
import { deriveValue } from '@shared/telemetry-derived'
import { UNAVAILABLE, type TelemetryValue } from '@shared/telemetry-value'
import {
  SAMPLE_BY_UNIT,
  SAMPLE_FIELDS,
  SAMPLE_WHEELS,
  SAMPLE_ZERO_PREFIXES,
  type SampleEntry
} from './sample-data'
import { t } from '@shared/ui-text'

const WHEEL_NAME = /^(tyre|brake|suspension)\.(front|rear)_(left|right)\.(\w+)$/
const WHEEL_INDEX: Readonly<Record<string, number>> = {
  front_left: 0,
  front_right: 1,
  rear_left: 2,
  rear_right: 3
}

const ENTRIES = new Map<string, TelemetryCatalogEntry>(
  TELEMETRY_CATALOG.map((entry) => [entry.name, entry])
)

function wheelSample(name: string): number | undefined {
  const match = WHEEL_NAME.exec(name)
  if (!match) return undefined
  const [, family, axle, side, field] = match
  return SAMPLE_WHEELS[family ?? '']?.[field ?? '']?.[WHEEL_INDEX[`${axle}_${side}`] ?? 0]
}

function sampleOf(entry: TelemetryCatalogEntry): SampleEntry {
  const exact = SAMPLE_FIELDS[entry.name]
  if (exact !== undefined) return exact
  if (entry.type === 'boolean') return false
  if (entry.type === 'text') return t('canvas.sampleValues.sample')
  const wheel = wheelSample(entry.name)
  if (wheel !== undefined) return wheel
  if (entry.labels !== undefined || SAMPLE_ZERO_PREFIXES.some((prefix) => entry.name.startsWith(prefix))) return 0
  return SAMPLE_BY_UNIT[entry.unit] ?? 0
}

function decode(entry: TelemetryCatalogEntry, sample: SampleEntry): TelemetryValue {
  const type = entry.type
  if (type === 'text') return { available: true, type, text: String(sample) }
  if (type === 'boolean') {
    const on = sample === true || sample === 1
    return { available: true, type, number: on ? 1 : 0, text: on ? '1' : '0' }
  }
  const real = type === 'float32'
  const raw = real ? Number(sample) : Math.trunc(Number(sample))
  return { available: true, type, number: real ? deviceFloat(raw) : raw, text: String(raw) }
}

const cache = new Map<string, TelemetryValue>()

export function readSampleValue(binding: string | undefined): TelemetryValue {
  if (binding === undefined) return UNAVAILABLE
  const cached = cache.get(binding)
  if (cached) return cached
  const entry = ENTRIES.get(binding)
  let value = UNAVAILABLE
  if (entry?.derived) {
    value = deriveValue(entry, readSampleValue(entry.derived.from))
  } else if (entry) {
    value = decode(entry, sampleOf(entry))
  }
  cache.set(binding, value)
  return value
}
