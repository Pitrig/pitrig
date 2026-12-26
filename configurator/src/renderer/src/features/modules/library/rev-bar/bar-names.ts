import type { LedEffect } from '@shared/configuration-schema'
import { gateRules } from '@shared/led-rules'

const NAMES: readonly RegExp[] = [
  /^(Rev track( \d+)?|Revs base)$/,
  /^(Revs( \d+| tail)?|Ready|Shift lights)$/,
  /^(Limiter( \d+)?|Shift flash)$/
]
const NUMBER = / (\d+)$/
const GEAR_FLASH = 'Shift flash'
const ENGINE = 'engine.'
const TRACK = 0
export const LIT = 1
export const LIMITER = 2

function readsEngine(effect: LedEffect): boolean {
  const { source, condition_source: colored } = effect
  return [source, colored, ...gateRules(effect)].some((read) => read?.binding?.startsWith(ENGINE))
}

export function rankOf(effect: LedEffect): number | undefined {
  const rank = NAMES.findIndex((name) => name.test(effect.id ?? ''))
  return rank === TRACK || (rank > TRACK && readsEngine(effect)) ? rank : undefined
}

export function isGearFlash(effect: LedEffect): boolean {
  return effect.id === GEAR_FLASH && rankOf(effect) === LIMITER
}

export function numberOf({ id = '' }: LedEffect): number {
  return Number(NUMBER.exec(id)?.[1] ?? 1)
}
