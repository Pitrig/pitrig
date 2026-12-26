export interface LampRun {
  first: number
  last: number
}

export function runOf(first: number, second: number): LampRun {
  return { first: Math.min(first, second), last: Math.max(first, second) }
}

export function holdsLamp(run: LampRun | null, lamp: number): boolean {
  return run !== null && lamp >= run.first && lamp <= run.last
}

export function withRun(
  lamps: ReadonlySet<number>,
  run: LampRun,
  adding: boolean
): Set<number> {
  const next = new Set(lamps)
  for (let lamp = run.first; lamp <= run.last; ++lamp) {
    if (adding) next.add(lamp)
    else next.delete(lamp)
  }
  return next
}
