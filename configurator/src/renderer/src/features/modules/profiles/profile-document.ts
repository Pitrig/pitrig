import {
  LED_PROFILE_NAME_CAPACITY,
  MAXIMUM_LED_PROFILES,
  type LedProfileChoice,
  type LedProfilesConfiguration
} from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { freeName } from '@shared/free-name'
import { profileCount, showsInProfile } from '@shared/led-profiles'
import { t } from '@shared/ui-text'
import { trimToBytes } from '@shared/value-format'
import { changeGroup } from '../layers/group-commands'
import { mutateModules } from '../modules-document'
import { followOrder } from './profile-view'

const NAME_BYTES = LED_PROFILE_NAME_CAPACITY - 1
const FIRST = 1

function numbersUpTo(count: number): number[] {
  return Array.from({ length: count }, (_, at) => at + 1)
}

function setMask(holder: { hidden_profiles?: number }, mask: number): void {
  if (mask === 0) delete holder.hidden_profiles
  else holder.hidden_profiles = mask
}

function changeProfiles(change: (settings: LedProfilesConfiguration) => void): void {
  mutateModules((configuration) => {
    const settings = { ...configuration.led_profiles }
    change(settings)
    if (settings.fallback === FIRST) delete settings.fallback
    if (settings.choices?.length === 0) delete settings.choices
    configuration.led_profiles = settings
  })
}

function rearrange(configuration: DeviceConfiguration, order: readonly number[]): void {
  const { profiles = [], choices, fallback = FIRST } = configuration.led_profiles ?? {}
  const placeOf = (number: number): number => order.indexOf(number) + 1
  const nextFallback = placeOf(fallback) || FIRST
  for (const group of configuration.led_groups ?? []) {
    setMask(
      group,
      order.reduce((mask, old, at) => (showsInProfile(group, old) ? mask : mask | (1 << at)), 0)
    )
  }
  if (order.length === 0) {
    delete configuration.led_profiles
    return
  }
  configuration.led_profiles = {
    ...(nextFallback === FIRST ? {} : { fallback: nextFallback }),
    profiles: order.flatMap((old) => profiles[old - 1] ?? []),
    ...(choices
      ? {
          choices: choices.map((choice) => ({
            ...choice,
            profile: placeOf(choice.profile ?? FIRST) || nextFallback
          }))
        }
      : {})
  }
}

function reorder(change: (order: number[]) => void): void {
  let order: number[] = []
  mutateModules((configuration) => {
    order = numbersUpTo(profileCount(configuration.led_profiles))
    change(order)
    rearrange(configuration, order)
  })
  followOrder(order)
}

export function addProfile(): void {
  changeProfiles((settings) => {
    const { profiles = [] } = settings
    if (profiles.length >= MAXIMUM_LED_PROFILES) return
    const taken = profiles.map(({ name = '' }) => name)
    settings.profiles = [
      ...profiles,
      { name: freeName(taken, t('modules.profiles.profile'), NAME_BYTES) }
    ]
  })
}

export function removeProfile(number: number): void {
  reorder((order) => order.splice(number - 1, 1))
}

export function moveProfile(number: number, step: 1 | -1): void {
  reorder((order) => {
    const [moved] = order.splice(number - 1, 1)
    if (moved !== undefined) order.splice(number - 1 + step, 0, moved)
  })
}

export function renameProfile(number: number, name: string): boolean {
  const next = trimToBytes(name.trim(), NAME_BYTES).trim()
  if (!next) return false
  changeProfiles((settings) => {
    settings.profiles = settings.profiles?.map((profile, at) =>
      at === number - 1 ? { ...profile, name: next } : profile
    )
  })
  return true
}

export function showGroupIn(group: string, number: number, on: boolean): void {
  const bit = 1 << (number - 1)
  changeGroup(group, (entry) => {
    const { hidden_profiles: hidden = 0 } = entry
    setMask(entry, on ? hidden & ~bit : hidden | bit)
  })
}

export function setFallback(number: number): void {
  changeProfiles((settings) => {
    settings.fallback = number
  })
}

export function changeChoices(change: (choices: LedProfileChoice[]) => LedProfileChoice[]): void {
  changeProfiles((settings) => {
    settings.choices = change(settings.choices ?? [])
  })
}
