import {
  MAXIMUM_INDICATOR_SEGMENTS,
  type LedEffect,
  type RgbColor
} from '@shared/configuration-schema'
import { SHIFT_PROGRESS } from '../demo-values'
import type { PanelSize } from '../library-types'

type RunKind = 'rows' | 'pairs' | 'along'

export interface BarRun {
  kind: RunKind
  from: number
  to: number
  move: number
}

export interface LampBox {
  left: number
  top: number
  width: number
  height: number
}

const LONGEST_RUN = Math.min(MAXIMUM_INDICATOR_SEGMENTS, 16)

export function boxOf(lamps: readonly number[], width: number): LampBox {
  const xs = lamps.map((lamp) => lamp % width)
  const ys = lamps.map((lamp) => Math.floor(lamp / width))
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  return { left, top, width: Math.max(...xs) - left + 1, height: Math.max(...ys) - top + 1 }
}

interface Step {
  lamps: number
  box: LampBox
}

function single(gap: number): number {
  return Math.abs(gap) === 1 ? gap : 0
}

function centreOf({ left, width }: LampBox): number {
  return left * 2 + width
}

function isPair({ lamps, box }: Step): boolean {
  return lamps === Math.min(2, box.width)
}

const MOVES: Readonly<Record<RunKind, (one: Step, two: Step) => number>> = {
  rows: (one, two) => single(two.box.top - one.box.top),
  pairs: (one, two) => {
    const wider = two.box.width - one.box.width
    const paired =
      isPair(one) &&
      isPair(two) &&
      one.box.top === two.box.top &&
      centreOf(one.box) === centreOf(two.box)
    return paired && Math.abs(wider) === 2 ? Math.sign(wider) : 0
  },
  along: (one, two) => {
    const inRow = one.lamps === 1 && two.lamps === 1 && one.box.top === two.box.top
    return inRow ? single(two.box.left - one.box.left) : 0
  }
}

function longestFrom(steps: readonly Step[], from: number, kind: RunKind): BarRun {
  let to = from
  let move: number | undefined
  while (to + 1 < steps.length && to + 1 - from < LONGEST_RUN) {
    const next = MOVES[kind](steps[to] as Step, steps[to + 1] as Step)
    if (next === 0 || (move !== undefined && next !== move)) break
    move = next
    ++to
  }
  return { kind, from, to, move: move ?? 1 }
}

export function barRuns(
  lamps: readonly (readonly number[])[],
  { width }: PanelSize
): BarRun[] {
  const steps = lamps.map((list) => ({ lamps: list.length, box: boxOf(list, width) }))
  if (steps.some(({ box }) => box.height > 1)) return []
  const runs: BarRun[] = []
  for (let from = 0; from < steps.length; ) {
    let best: BarRun = { kind: 'rows', from, to: from, move: 1 }
    for (const kind of ['rows', 'pairs', 'along'] as const) {
      const run = longestFrom(steps, from, kind)
      const narrowest = Math.min(steps[from]?.box.width ?? 0, steps[run.to]?.box.width ?? 0)
      if (kind === 'pairs' && narrowest > 2) continue
      if (run.to > best.to) best = run
    }
    runs.push(best)
    from = best.to + 1
  }
  return runs
}

export function runLayer(
  { kind, from, to, move }: BarRun,
  colorAt: (step: number) => RgbColor,
  lightsAt: (step: number) => number
): LedEffect {
  const size = to - from + 1
  return {
    type: 'steps',
    source: { binding: SHIFT_PROGRESS },
    ...(kind === 'pairs' ? { mirrored: true } : {}),
    ...(move < 0 ? { inverted: true } : {}),
    minimum: Number(lightsAt(from).toFixed(3)),
    maximum: Number(lightsAt(to + 1).toFixed(3)),
    steps: Array.from({ length: size }, (_, index) => ({
      threshold: Number(((index + 1) / size).toFixed(4)),
      color: colorAt(from + index + 1)
    }))
  }
}
