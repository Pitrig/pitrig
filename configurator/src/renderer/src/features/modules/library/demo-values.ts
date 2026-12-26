import { GAME_RUNNING } from '../no-game'
import type { Demo, DemoValues } from './library-types'
import { TURN } from './picture-parts'

export const GEAR = 'transmission.gear_number'
export const SHIFT_PROGRESS = 'engine.shift_progress'
export const SHIFT_PERCENT = 'engine.shift_percent'
export const GEAR_SECONDS = 4.2
const LIMIT_SECONDS = 1.3
const DROP_SECONDS = 0.25
const CHANGE_SECONDS = 0.4

export function clamp(value: number, low = 0, high = 1): number {
  return Math.min(Math.max(value, low), high)
}

export function phaseOf(seconds: number, period: number): number {
  return (seconds % period) / period
}

export function swing(seconds: number, period: number): number {
  return 0.5 - 0.5 * Math.cos(TURN * phaseOf(seconds, period))
}

export function sway(seconds: number, period: number): number {
  return Math.sin(TURN * phaseOf(seconds, period))
}

export function pulse(seconds: number, period: number, share: number): number {
  return phaseOf(seconds, period) < share ? 1 : 0
}

export function turned<Step>(steps: readonly Step[], every: number, seconds: number): Step {
  return steps[Math.floor(seconds / every) % steps.length] as Step
}

export function revsAt(seconds: number, period = GEAR_SECONDS): DemoValues {
  const at = seconds % period
  const climb = period - LIMIT_SECONDS
  if (at < climb) {
    const share = at / climb
    const progress = clamp(share * share * 0.35 + share * 0.67, 0, 0.999) * 100
    return { [SHIFT_PROGRESS]: progress, [SHIFT_PERCENT]: 70 + progress * 0.299 }
  }
  return at < period - DROP_SECONDS
    ? { [SHIFT_PROGRESS]: 100, [SHIFT_PERCENT]: 101 }
    : { [SHIFT_PROGRESS]: 0, [SHIFT_PERCENT]: 60 }
}

export function gearsAt(seconds: number, period = GEAR_SECONDS): DemoValues {
  return { ...revsAt(seconds, period), [GEAR]: 2 + (Math.floor(seconds / period) % 4) }
}

export function held(values: DemoValues): Demo {
  return () => values
}

export const noGame: Demo = held({ [GAME_RUNNING]: 0 })

export function pulsed(binding: string, period: number, share: number): Demo {
  return (seconds) => ({ [binding]: pulse(seconds, period, share) })
}

export function changed(binding: string, from: number, to: number, period: number): Demo {
  return (seconds) => ({ [binding]: seconds % period < CHANGE_SECONDS ? from : to })
}

export function pedalsAt(seconds: number): DemoValues {
  return {
    'vehicle.throttle': clamp(sway(seconds, 4) * 1.3) * 100,
    'vehicle.brake': clamp(-sway(seconds, 4) * 1.4) * 100
  }
}

export function turboAt(seconds: number): DemoValues {
  const at = phaseOf(seconds, 3)
  return { 'engine.turbo_level': clamp(at * 1.5) * 100 * (at < 0.86 ? 1 : 0.2) }
}

const SECTOR_BITS = [1, 1, 2, 3, 2, 4] as const
const SECTOR_TIMES = [
  [0, 0, 0],
  [2, 0, 0],
  [2, 3, 0],
  [2, 3, 1],
  [2, 3, 1]
] as const

export function sectorYellowsAt(seconds: number): DemoValues {
  const bits = turned(SECTOR_BITS, 1.1, seconds)
  return {
    'session.flag.sector_yellow': 1,
    'session.flag.sector_1_yellow': bits & 1,
    'session.flag.sector_2_yellow': (bits >> 1) & 1,
    'session.flag.sector_3_yellow': (bits >> 2) & 1
  }
}

export function sectorTimesAt(seconds: number): DemoValues {
  const statuses = turned(SECTOR_TIMES, 1.2, seconds)
  return Object.fromEntries(
    statuses.map((status, sector) => [`session.sector.${sector + 1}_status`, status])
  )
}

export function turnSignalsAt(seconds: number): DemoValues {
  const bits = turned([1, 1, 1, 0, 2, 2, 2, 0], 0.7, seconds)
  return { 'vehicle.lights.turn_left': bits & 1, 'vehicle.lights.turn_right': bits >> 1 }
}

export function drsAt(seconds: number, opens: number, closes: number): DemoValues {
  const at = phaseOf(seconds, 5)
  return {
    'vehicle.drs.available': at < opens ? 1 : 0,
    'vehicle.drs.active': at >= opens && at < closes ? 1 : 0
  }
}

export function aidsAt(seconds: number): DemoValues {
  const at = phaseOf(seconds, 4)
  return {
    'vehicle.aids.abs_active': at < 0.4 ? 1 : 0,
    'vehicle.aids.traction_control_active': at > 0.5 && at < 0.9 ? 1 : 0
  }
}
