import type { PanelSize } from '../library-types'

export type LampSteps = readonly (readonly number[])[]

export interface Brush {
  mirror: boolean
  oneStep: boolean
}

export function stepWith(steps: LampSteps, lamp: number): number {
  return steps.findIndex((lamps) => lamps.includes(lamp))
}

export function sameSteps(one: LampSteps, two: LampSteps): boolean {
  if (one.length !== two.length) return false
  return one.every((lamps, step) => {
    const other = new Set(two[step])
    return lamps.length === other.size && lamps.every((lamp) => other.has(lamp))
  })
}

export function movedStep(steps: LampSteps, from: number, to: number): LampSteps {
  const next = [...steps]
  const place = Math.min(Math.max(to, 0), steps.length - 1)
  next.splice(place, 0, ...next.splice(from, 1))
  return next
}

export function mergedStep(steps: LampSteps, at: number): LampSteps {
  const joined = [...(steps[at - 1] ?? []), ...(steps[at] ?? [])]
  return [...steps.slice(0, at - 1), joined, ...steps.slice(at + 1)]
}

export function withoutLamp(steps: LampSteps, lamp: number): LampSteps {
  return steps
    .map((lamps) => lamps.filter((other) => other !== lamp))
    .filter((lamps) => lamps.length > 0)
}

export function splitStep(steps: LampSteps, lamp: number): LampSteps {
  const at = stepWith(steps, lamp)
  const left = steps.map((lamps) => lamps.filter((other) => other !== lamp))
  return [...left.slice(0, at + 1), [lamp], ...left.slice(at + 1)]
}

export function withCovered(
  edited: LampSteps,
  drawn: LampSteps,
  covered: (lamp: number) => boolean
): LampSteps {
  if (edited.length === 0) return edited
  const next = edited.map((lamps) => [...lamps])
  let last = -1
  for (const lamps of drawn) {
    const hidden = lamps.filter(covered)
    const beside = lamps.find((lamp) => !covered(lamp) && stepWith(next, lamp) >= 0)
    if (beside !== undefined) {
      last = stepWith(next, beside)
      next[last]?.push(...hidden)
    } else if (hidden.length > 0) {
      last += 1
      next.splice(last, 0, hidden)
    }
  }
  return next
}

export function paintedSteps(
  steps: LampSteps,
  lamp: number,
  { mirror, oneStep }: Brush,
  { width }: PanelSize,
  fresh: boolean,
  hidden: (lamp: number) => boolean
): LampSteps | undefined {
  const column = lamp % width
  const twin = lamp - column + width - 1 - column
  const added = [...new Set(mirror ? [lamp, twin] : [lamp])].filter(
    (one) => stepWith(steps, one) < 0 && !hidden(one)
  )
  if (added.length === 0) return undefined
  const last = steps.at(-1)
  if (oneStep && !fresh && last) return [...steps.slice(0, -1), [...last, ...added]]
  return [...steps, added]
}
