import type { LedEffect } from '@shared/configuration-schema'
import { without } from '../library/layer-parts'

type Layers = readonly LedEffect[]

export interface Gathered {
  effects: LedEffect[]
  picked: number[]
}

export interface Stepped {
  effects: LedEffect[]
  at: number
}

export function lastIn(effects: Layers, group: string | undefined): number {
  return effects.map((effect) => effect.group).lastIndexOf(group)
}

function pickedOf(effects: Layers, picked: ReadonlySet<LedEffect>): number[] {
  return effects.flatMap((effect, at) => (picked.has(effect) ? [at] : []))
}

function chosen(effects: Layers, indices: readonly number[]): LedEffect[] {
  return [...indices].sort((one, two) => one - two).flatMap((index) => effects[index] ?? [])
}

function pastRun(effects: Layers, at: number): number {
  const group = effects[at]?.group
  return group && effects[at - 1]?.group === group ? lastIn(effects, group) + 1 : at
}

export function joined(effects: Layers, indices: readonly number[], group: string): Gathered {
  const picks = chosen(effects, indices)
  const [stay, come] = [true, false].map((isIn) =>
    picks.filter((effect) => (effect.group === group) === isIn)
  ) as [LedEffect[], LedEffect[]]
  const rest = effects.filter((effect) => !come.includes(effect))
  const members = come.map((effect) => ({ ...effect, group }))
  const held = lastIn(rest, group)
  const at = held >= 0 ? held + 1 : pastRun(rest, Math.min(...indices))
  const next = [...rest.slice(0, at), ...members, ...rest.slice(at)]
  return { effects: next, picked: pickedOf(next, new Set([...stay, ...members])) }
}

export function parted(effects: Layers, indices: readonly number[]): Gathered {
  const next = [...effects]
  const free = new Set<LedEffect>()
  for (const effect of chosen(effects, indices).reverse()) {
    const from = next.indexOf(effect)
    const to = effect.group ? lastIn(next, effect.group) : from
    const alone = without(effect, 'group')
    next.splice(from, 1)
    next.splice(to, 0, alone)
    free.add(alone)
  }
  return { effects: next, picked: pickedOf(next, free) }
}

function isAlone(effects: Layers, { group }: LedEffect): boolean {
  return effects.filter((effect) => effect.group === group).length === 1
}

export function movedTo(effects: Layers, from: number, to: number): LedEffect[] {
  const moved = effects[from]
  const met = effects[to]
  if (!moved || !met || from === to) return [...effects]
  const group = met.group ?? (isAlone(effects, moved) ? moved.group : undefined)
  const next = effects.filter((_, index) => index !== from)
  next.splice(to, 0, group ? { ...moved, group } : without(moved, 'group'))
  return next
}

export function movedRun(effects: Layers, run: readonly number[], before: number): LedEffect[] {
  const members = new Set(run)
  const moved = effects.filter((_, index) => members.has(index))
  const kept = (from: number, to: number): LedEffect[] =>
    effects.slice(from, to).filter((_, offset) => !members.has(from + offset))
  return [...kept(0, before), ...moved, ...kept(before, effects.length)]
}

export function stepped(effects: Layers, from: number, step: 1 | -1): Stepped {
  const moved = effects[from]
  let at = from + step
  const met = effects[at]?.group
  if (!moved?.group || !met || !isAlone(effects, moved)) {
    return { effects: movedTo(effects, from, at), at }
  }
  while (effects[at + step]?.group === met) at += step
  return { effects: movedRun(effects, [from], step > 0 ? at + 1 : at), at }
}
