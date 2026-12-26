import {
  MAXIMUM_LED_EFFECTS,
  MAXIMUM_LED_PARTS,
  type HardwareDeviceConfiguration,
  type LedEffect
} from '@shared/configuration-schema'
import { layerShape } from './layer-shape'
import { growDevice, mutateEffects } from '../modules-document'

const LAMPLESS: ReadonlySet<string> = new Set(['id', 'parts', 'layout'])

export function mergeGroups(device: HardwareDeviceConfiguration): number[][] {
  if (device.type !== 'rgb_strip') return []
  const effects = device.effects ?? []
  const groups = new Map<string, number[]>()
  for (const [index, effect] of effects.entries()) {
    const parts = effect.parts ?? []
    if (parts.length === 0) continue
    if (parts.length > 1 && (effect.layout ?? 'joined') !== 'each') continue
    const key = layerShape(effect, LAMPLESS)
    const group = groups.get(key)
    if (group) group.push(index)
    else groups.set(key, [index])
  }
  return [...groups.values()].filter(
    (group) =>
      group.length > 1 &&
      group.reduce((total, index) => total + (effects[index]?.parts?.length ?? 0), 0) <=
        MAXIMUM_LED_PARTS
  )
}

export function mergeLayers(output: number, groups: readonly (readonly number[])[]): void {
  mutateEffects(output, (effects) => {
    const doomed = new Set<number>()
    for (const [keep, ...rest] of groups) {
      const target = keep === undefined ? undefined : effects[keep]
      if (!target) continue
      const seen = new Set<string>()
      target.parts = [keep as number, ...rest]
        .flatMap((index) => effects[index]?.parts ?? [])
        .filter((part) => {
          const key = `${part.from ?? 0}:${part.count ?? 1}:${part.reversed ? 1 : 0}`
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
      target.layout = 'each'
      for (const index of rest) doomed.add(index)
    }
    const kept = effects.filter((_, index) => !doomed.has(index))
    effects.splice(0, effects.length, ...kept)
  })
}

export function duplicateEffects(output: number, indices: readonly number[]): number[] {
  const picked = new Set(indices)
  const copies: number[] = []
  const grown = growDevice(output, (device) => {
    const effects = device.effects ?? []
    const originals = effects.filter((_, index) => picked.has(index))
    if (effects.length + originals.length > MAXIMUM_LED_EFFECTS) return
    const next: LedEffect[] = []
    for (const effect of effects) {
      next.push(effect)
      const together = originals.filter(({ group }) => group === effect.group)
      if (together.at(-1) !== effect) continue
      copies.push(...together.map((_, offset) => next.length + offset))
      next.push(...together.map((original) => structuredClone(original)))
    }
    device.effects = next
  })
  return grown ? copies : []
}

export function removeEffects(output: number, indices: readonly number[]): void {
  const doomed = new Set(indices)
  mutateEffects(output, (effects) => {
    const kept = effects.filter((_, index) => !doomed.has(index))
    effects.splice(0, effects.length, ...kept)
  })
}

export function updateEffects(
  output: number,
  indices: readonly number[],
  mutation: (effect: LedEffect) => void
): void {
  const chosen = new Set(indices)
  mutateEffects(output, (effects) => {
    for (const [index, effect] of effects.entries()) {
      if (chosen.has(index)) mutation(effect)
    }
  })
}
