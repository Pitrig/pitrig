import {
  LED_GROUP_ID_CAPACITY,
  MAXIMUM_LED_GROUPS,
  type LedGroup
} from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { freeName } from '@shared/free-name'
import { trimToBytes } from '@shared/value-format'

const NAME_BYTES = LED_GROUP_ID_CAPACITY - 1
const NUMBERED_BYTES = NAME_BYTES - 3
const DANGLING = /(?:[\s:,]+[\p{Script=Latin}\p{Script=Cyrillic}]{1,3})*[\s:,]*$/u

export type GroupChoice = string | undefined
export const NEW_GROUP = ''

type Groups = readonly LedGroup[] | undefined

function inWholeWords(name: string, bytes: number): string {
  const cut = trimToBytes(name, bytes)
  const end = name[cut.length] === ' ' ? cut.length : cut.lastIndexOf(' ')
  return cut === name || end <= 0 ? cut : cut.slice(0, end).replace(DANGLING, '')
}

export function trimmedGroupName(name: string): string {
  return trimToBytes(name.trim(), NAME_BYTES).trim()
}

export function freeGroupName(groups: Groups, wanted: string): string {
  const taken = (groups ?? []).map(({ id = '' }) => id)
  const whole = inWholeWords(wanted, NAME_BYTES)
  if (!taken.includes(whole)) return whole
  return freeName(taken, inWholeWords(wanted, NUMBERED_BYTES), NAME_BYTES)
}

export function hasRoomForGroup(groups: Groups): boolean {
  return (groups ?? []).length < MAXIMUM_LED_GROUPS
}

export function groupsLeft(
  { led_groups: groups = [], hardware = [] }: DeviceConfiguration,
  output: number,
  removed: readonly number[]
): readonly LedGroup[] {
  const left = hardware.flatMap(({ effects = [] }, at) =>
    effects.filter((_, index) => at !== output || !removed.includes(index))
  )
  return groups.filter(({ id }) => left.some(({ group }) => group === id))
}

export function keepGroup(configuration: DeviceConfiguration, id: string): void {
  const groups = configuration.led_groups ?? []
  if (!groups.some((group) => group.id === id)) configuration.led_groups = [...groups, { id }]
}

export function dropGroup(configuration: DeviceConfiguration, id: GroupChoice): void {
  configuration.led_groups = configuration.led_groups?.filter((group) => group.id !== id)
}

export function dropEmptyGroups(configuration: DeviceConfiguration): void {
  if (!configuration.led_groups) return
  const groups = [...groupsLeft(configuration, -1, [])]
  if (groups.length > 0) configuration.led_groups = groups
  else delete configuration.led_groups
}
