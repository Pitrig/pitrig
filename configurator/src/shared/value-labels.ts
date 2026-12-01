import type { FieldLabelSet, ValueTransform } from './configuration-schema'
import { TELEMETRY_CATALOG, TELEMETRY_LABEL_SETS, TELEMETRY_QUANTITIES } from './telemetry-catalog'
import type { TelemetryValue } from './telemetry-value'

const LABELS_OF_FIELD: ReadonlyMap<string, string> = new Map(
  TELEMETRY_CATALOG.flatMap((entry) => ('labels' in entry && entry.labels ? [[entry.name, entry.labels]] : []))
)

const CHOICES_OF_FIELD: ReadonlyMap<string, readonly { scale: number; offset: number }[]> = new Map(
  Object.values(TELEMETRY_QUANTITIES).map((quantity) => [quantity.field, quantity.choices])
)

function integerCode(value: TelemetryValue): number | undefined {
  if (!value.available || value.number === undefined) return undefined
  if (value.type === 'int32' || value.type === 'uint32' || value.type === 'boolean') {
    return Math.trunc(value.number)
  }
  return undefined
}

export function labelText(
  sets: readonly FieldLabelSet[] | undefined,
  binding: string | undefined,
  value: TelemetryValue
): string | undefined {
  const code = integerCode(value)
  if (code === undefined || !binding) return undefined
  const set = sets?.find((entry) => entry.field === binding)
  return set?.labels?.find((label) => (label.code ?? 0) === code)?.text
}

export function unitTransform(
  transform: ValueTransform | undefined,
  read: (binding: string) => TelemetryValue
): ValueTransform | undefined {
  if (transform?.type !== 'number' || !transform.unit) return transform
  const code = integerCode(read(transform.unit))
  const choice = code === undefined ? undefined : CHOICES_OF_FIELD.get(transform.unit)?.[code]
  return choice ? { ...transform, scale: choice.scale, offset: choice.offset } : transform
}

export function withLabelSets(
  sets: readonly FieldLabelSet[] | undefined,
  fields: Iterable<string>
): FieldLabelSet[] | undefined {
  const next = [...(sets ?? [])]
  for (const field of fields) {
    const words = TELEMETRY_LABEL_SETS[LABELS_OF_FIELD.get(field) ?? '']
    if (!words || next.some((set) => set.field === field)) continue
    next.push({
      field,
      labels: Object.entries(words).map(([code, text]) => ({ code: Number(code), text }))
    })
  }
  return next.length > 0 ? next : sets === undefined ? undefined : next
}
