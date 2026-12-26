import {
  FIELD_RANGES,
  MAXIMUM_LED_GROUPS,
  MAXIMUM_WIDGET_CONDITIONS,
  type ApplicationConfiguration,
  type LedGroup
} from '../configuration-schema'
import { t } from '../ui-text'
import { labelOfDevice, labelOfEffect } from './hardware'
import { findRuleError, findRuleFieldError, findRuleShapeError } from './led-conditions'
import { findBoundError } from './ranges'
import { badList, shownId, type UnknownNames } from './values'

function findGroupError(
  group: LedGroup,
  label: string,
  unknownNames: UnknownNames
): string | undefined {
  return (
    badList(group.conditions, MAXIMUM_WIDGET_CONDITIONS, label, 'rules') ??
    findRuleShapeError(group, label) ??
    findBoundError(group, FIELD_RANGES['LedGroup'], label) ??
    findRuleFieldError(group, label, unknownNames, true) ??
    findRuleError(group, label)
  )
}

function findMemberError(
  configuration: ApplicationConfiguration,
  names: ReadonlySet<string>
): string | undefined {
  for (const [index, device] of (configuration.hardware ?? []).entries()) {
    for (const [order, effect] of (device.effects ?? []).entries()) {
      if (!effect.group || names.has(effect.group)) continue
      const label = labelOfEffect(effect, order, labelOfDevice(device, index))
      return t('validation.ledGroups.labelNamesAMissingGroup', { label, id: shownId(effect.group) })
    }
  }
  return undefined
}

export function findLedGroupError(
  configuration: ApplicationConfiguration,
  unknownNames: UnknownNames
): string | undefined {
  const groups = configuration.led_groups
  const owner = t('validation.ledGroups.theLayerGroups')
  const listError = badList(groups, MAXIMUM_LED_GROUPS, owner, { field: 'led_groups' })
  if (listError) return listError
  const names = new Set<string>()
  for (const [index, group] of (groups ?? []).entries()) {
    const id = group.id ?? ''
    if (id === '') return t('validation.ledGroups.groupNumberHasNoName', { number: index + 1 })
    if (names.has(id)) return t('validation.ledGroups.twoGroupsShareTheName', { id: shownId(id) })
    names.add(id)
    const error = findGroupError(group, t('validation.ledGroups.groupId', { id: shownId(id) }), unknownNames)
    if (error) return error
  }
  return findMemberError(configuration, names)
}
