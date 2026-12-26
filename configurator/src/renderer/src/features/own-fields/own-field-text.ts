import {
  OWN_FIELD_RATE_VALUES,
  OWN_FIELD_SOURCE_VALUES,
  type OwnField,
  type OwnFieldRate,
  type OwnFieldSource
} from '@shared/configuration-schema'
import { SIMHUB_RATE_HERTZ } from '@shared/simhub-data'
import { OWN_FIELD_TYPES } from '@shared/telemetry-catalog'
import { t } from '@shared/ui-text'

export const MISSING_PROPERTY = 'missing'

interface Choice<Value extends string> {
  value: Value
  label: string
}

const SOURCE_LABELS: Record<OwnFieldSource, string> = {
  property: t('ownFields.source.property'),
  ncalc: t('ownFields.source.ncalc'),
  javascript: t('ownFields.source.javascript')
}

const KIND_LABELS: Readonly<Record<string, string>> = {
  float32: t('ownFields.kind.number'),
  int32: t('ownFields.kind.whole'),
  boolean: t('ownFields.kind.onOff'),
  text: t('ownFields.kind.text')
}

export const SOURCE_CHOICES: readonly Choice<OwnFieldSource>[] = OWN_FIELD_SOURCE_VALUES.map(
  (value) => ({ value, label: SOURCE_LABELS[value] })
)

export const KIND_CHOICES: readonly Choice<string>[] = Object.entries(OWN_FIELD_TYPES).map(
  ([value, type]) => ({ value, label: KIND_LABELS[type] ?? type })
)

export const RATE_CHOICES: readonly Choice<OwnFieldRate>[] = OWN_FIELD_RATE_VALUES.map((value) => ({
  value,
  label: t('ownFields.rate', { hertz: SIMHUB_RATE_HERTZ[value] })
}))

export function kindLabel({ id = '' }: OwnField): string {
  return KIND_CHOICES.find(({ value }) => id.startsWith(value))?.label ?? ''
}

export function sourceLabel({ source = 'property' }: OwnField): string {
  return SOURCE_LABELS[source]
}

export function lastPartOf(property: string): string {
  return property.split('.').at(-1) || property
}

export function problemText(problem: string): string {
  const [code = '', ...rest] = problem.split(':')
  const detail = rest.join(':')
  switch (code) {
    case MISSING_PROPERTY:
      return t('ownFields.problem.missing')
    case 'refused':
      return t('ownFields.problem.refused')
    case 'engine':
      return t('ownFields.problem.engine')
    case 'failed':
      return t('ownFields.problem.failed')
    case 'slow':
      return t('ownFields.problem.slow')
    case 'type':
      return t('ownFields.problem.type', { value: detail })
    default:
      return t('ownFields.problem.formula', { text: detail || code })
  }
}
