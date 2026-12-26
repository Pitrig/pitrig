import {
  FIELD_RANGES,
  MAXIMUM_LED_PROFILES,
  type ApplicationConfiguration
} from '../configuration-schema'
import { arrayOf } from '../configuration-access'
import { t } from '../ui-text'
import { findBoundError } from './ranges'
import { badList, shownId } from './values'

function missingProfile(owner: string, number: number): string {
  return t('validation.ledProfiles.ownerNamesAMissingProfile', { owner, number })
}

export function findLedProfileError(configuration: ApplicationConfiguration): string | undefined {
  const settings = configuration.led_profiles
  const owner = t('validation.ledProfiles.theLedProfiles')
  const error =
    badList(settings?.profiles, MAXIMUM_LED_PROFILES, owner, { field: 'profiles' }) ??
    badList(settings?.choices, Number.POSITIVE_INFINITY, owner, { field: 'choices' }) ??
    findBoundError(settings, FIELD_RANGES.LedProfilesConfiguration, owner)
  if (error) return error
  const profiles = arrayOf(settings?.profiles)
  const unnamed = profiles.findIndex(({ name }) => !name)
  if (unnamed >= 0) {
    return t('validation.ledProfiles.profileNumberHasNoName', { number: unnamed + 1 })
  }
  const fallback = settings?.fallback ?? 1
  if (fallback > Math.max(profiles.length, 1)) return missingProfile(owner, fallback)
  for (const { id, hidden_profiles: hidden = 0 } of arrayOf(configuration.led_groups)) {
    if (hidden >> profiles.length !== 0) {
      const group = t('validation.ledGroups.groupId', { id: shownId(id) })
      return missingProfile(group, 32 - Math.clz32(hidden))
    }
  }
  return undefined
}

export function findLedProfileDraftError(configuration: ApplicationConfiguration): string | undefined {
  const { profiles, choices } = configuration.led_profiles ?? {}
  const known = Math.max(arrayOf(profiles).length, 1)
  const lost = arrayOf(choices).find(({ profile = 1 }) => profile > known)
  if (!lost) return undefined
  const owner = t('validation.ledProfiles.theChoiceOfGame', { game: lost.car_name || lost.car || lost.game || '' })
  return missingProfile(owner, lost.profile ?? 1)
}
