import type { LedGroup, LedProfileChoice, LedProfilesConfiguration } from './configuration-schema'

export const PROFILE_BINDING = 'input.led_profile'

export interface ActiveProfile {
  number: number
  told: number
}

export function profileCount(settings: LedProfilesConfiguration | undefined): number {
  return settings?.profiles?.length ?? 0
}

export function firstProfile(settings: LedProfilesConfiguration | undefined): ActiveProfile {
  return { number: settings?.fallback ?? 1, told: 0 }
}

export function followedProfile(
  { number, told }: ActiveProfile,
  settings: LedProfilesConfiguration | undefined,
  wanted: number
): ActiveProfile {
  const isNew = wanted !== told && wanted >= 1 && wanted <= profileCount(settings)
  return { number: isNew ? wanted : number, told: wanted }
}

export function choiceFor(
  choices: readonly LedProfileChoice[] | undefined,
  game: string,
  car: string
): LedProfileChoice | undefined {
  const sameName = (name: string | undefined, wanted: string): boolean =>
    (name ?? '').toUpperCase() === wanted.toUpperCase()
  return choices?.find((choice) => sameName(choice.game, game) && sameName(choice.car, car))
}

export function calledProfile(
  settings: LedProfilesConfiguration | undefined,
  game: string,
  car: string
): number {
  if (!settings || !game) return 0
  const { choices, fallback = 1 } = settings
  const choice = choiceFor(choices, game, car) ?? choiceFor(choices, game, '')
  return choice ? (choice.profile ?? 1) : fallback
}

export function showsInProfile({ hidden_profiles: hidden = 0 }: LedGroup, profile: number): boolean {
  return ((hidden >> (profile - 1)) & 1) === 0
}
