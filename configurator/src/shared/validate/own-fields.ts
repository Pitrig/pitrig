import {
  MAXIMUM_OWN_FIELDS,
  OWN_FIELD_EXPRESSION_CAPACITY,
  OWN_FIELD_NAME_CAPACITY,
  type ApplicationConfiguration
} from '../configuration-schema'
import { arrayOf } from '../configuration-access'
import { OWN_FIELD_CATEGORY, fieldOfWireId } from '../telemetry-fields'
import { t } from '../ui-text'
import { textBytes } from '../value-format'
import { badList, shownId } from './values'

function fits(text: string | undefined, capacity: number): boolean {
  return Boolean(text) && textBytes(text ?? '') < capacity
}

export function findOwnFieldError(configuration: ApplicationConfiguration): string | undefined {
  return badList(
    configuration.own_fields,
    Number.POSITIVE_INFINITY,
    t('validation.ownFields.theList'),
    { field: 'own_fields' }
  )
}

export function findOwnFieldDraftError(configuration: ApplicationConfiguration): string | undefined {
  const fields = arrayOf(configuration.own_fields)
  if (fields.length > MAXIMUM_OWN_FIELDS) return t('ownFields.tooMany', { count: MAXIMUM_OWN_FIELDS })
  const seen = new Set<string>()
  for (const { id = '', name, expression } of fields) {
    const usable =
      fieldOfWireId(id)?.category === OWN_FIELD_CATEGORY &&
      !seen.has(id) &&
      fits(name, OWN_FIELD_NAME_CAPACITY) &&
      fits(expression, OWN_FIELD_EXPRESSION_CAPACITY)
    if (!usable) {
      return t('validation.ownFields.notUsable', {
        name: name || shownId(id),
        nameBytes: OWN_FIELD_NAME_CAPACITY - 1,
        expressionBytes: OWN_FIELD_EXPRESSION_CAPACITY - 1
      })
    }
    seen.add(id)
  }
  return undefined
}
