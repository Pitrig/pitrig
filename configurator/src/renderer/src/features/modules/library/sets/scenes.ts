import { t } from '@shared/ui-text'
import {
  clamp,
  GEAR,
  pedalsAt,
  revsAt,
  SHIFT_PERCENT,
  SHIFT_PROGRESS,
  sway,
  swing
} from '../demo-values'
import { CAR_ON_LEFT } from '../../combined-fields'
import type { SetFlag } from '../flag-looks'
import { FLAG_BINDINGS } from '../flag-signs'
import { flagName } from '../flag-texts'
import type { Demo, DemoValues } from '../library-types'
import { WHEELS } from '../panel/panel-parts'

export type SceneId =
  | SetFlag
  | 'gear'
  | 'tyres'
  | 'tiles'
  | 'brake'
  | 'traction'
  | 'pedals'
  | 'handbrake'
  | 'fuel'
  | 'limiter'
  | 'box'
  | 'drs'
  | 'boost'
  | 'heat'
  | 'pitnow'
  | 'penalty'
  | 'rain'
  | 'delta'
  | 'badlap'
  | 'carOnLeft'
  | 'idle'

export interface Scene {
  name: string
  seconds: number
  values: Demo
  idle?: boolean
}

const GEAR_PERIOD = 3.2
const FLAG_SECONDS = 4
const GREEN_SECONDS = 0.9

function warmth(seconds: number): DemoValues {
  return Object.fromEntries(
    WHEELS.flatMap((wheel, at) => [
      [`tyre.${wheel}.temperature_grade`, 0.7 + 0.5 * swing(seconds + at, 9)],
      [`brake.${wheel}.temperature_grade`, 0.5 + 1.2 * swing(seconds + (at % 2) * 0.3, 5)]
    ])
  )
}

function driving(seconds: number): DemoValues {
  return {
    ...revsAt(seconds, GEAR_PERIOD),
    [GEAR]: 2 + (Math.floor(seconds / GEAR_PERIOD) % 4),
    'vehicle.throttle': 100,
    'vehicle.brake': 0,
    ...warmth(seconds)
  }
}

function cruising(seconds: number): DemoValues {
  return {
    [GEAR]: 4,
    [SHIFT_PROGRESS]: 34 + 9 * Math.sin(seconds * 1.7),
    [SHIFT_PERCENT]: 78,
    'vehicle.throttle': 60,
    'vehicle.brake': 0,
    ...warmth(seconds)
  }
}

function during(seconds: number, from: number, to: number): number {
  return seconds > from && seconds < to ? 1 : 0
}

function scene(name: string, seconds: number, values: Demo): Scene {
  return { name, seconds, values: (at) => ({ ...cruising(at), ...values(at) }) }
}

function shows(name: string, seconds: number, binding: string, more: DemoValues = {}): Scene {
  return scene(name, seconds, (at) => ({ ...more, [binding]: during(at, 0.2, seconds - 0.2) }))
}

function flagScene(flag: Exclude<SetFlag, 'sectors'>): Scene {
  const until = flag === 'green' ? GREEN_SECONDS : FLAG_SECONDS - 0.3
  return scene(flagName(flag), FLAG_SECONDS, (at) => ({
    [FLAG_BINDINGS[flag]]: during(at, 0.2, until)
  }))
}

export const SCENES: Readonly<Record<SceneId, Scene>> = {
  gear: {
    name: t('modules.library.scenes.speedingUp'),
    seconds: GEAR_PERIOD * 2,
    values: driving
  },
  tyres: { name: t('modules.library.scenes.driving'), seconds: 5, values: cruising },
  tiles: {
    name: t('modules.library.scenes.driving'),
    seconds: 8,
    values: (at) => ({
      ...driving(at),
      'session.sector.1_status': at % 8 > 1 ? 2 : 0,
      'session.sector.2_status': at % 8 > 3.5 ? 3 : 0,
      'session.sector.3_status': at % 8 > 6 ? 1 : 0,
      'vehicle.energy.percent': 10 + 85 * swing(at, 8)
    })
  },
  brake: scene(t('modules.library.scenes.braking'), 3.6, (at) => ({
    [GEAR]: Math.max(2, 5 - Math.floor(at * 1.2)),
    [SHIFT_PROGRESS]: 60 - 14 * at,
    'vehicle.throttle': 0,
    'vehicle.brake': clamp(1.15 - at * 0.2) * 100,
    'vehicle.aids.abs_active': during(at, 0.4, 2.8)
  })),
  traction: scene(t('modules.library.scenes.cornerExit'), 3.4, (at) => ({
    [GEAR]: 2,
    [SHIFT_PROGRESS]: 30 + 17 * at,
    'vehicle.throttle': 70 + 30 * swing(at, 0.6),
    'vehicle.aids.traction_control_active': during(at, 0.4, 2.6)
  })),
  pedals: scene(t('modules.library.panel.pedals.name'), 4, pedalsAt),
  handbrake: scene(t('modules.library.strip.handbrake.name'), 2.8, (at) => ({
    'vehicle.throttle': 40,
    'vehicle.handbrake': during(at, 0.5, 2.2) * 80
  })),
  fuel: scene(t('modules.library.strip.lowFuel.name'), 4.4, (at) => ({
    'vehicle.fuel.laps_remaining': during(at, 0.3, 4.1) ? 1.4 : 9
  })),
  limiter: shows(t('modules.library.strip.limiter.name'), 4.4, 'vehicle.pit_limiter', {
    [GEAR]: 2
  }),
  box: shows(t('modules.library.strip.pitBox.name'), 3, 'vehicle.in_pit_box', {
    [GEAR]: 0,
    [SHIFT_PROGRESS]: 0
  }),
  drs: scene(t('modules.library.strip.drs.name'), 4.6, (at) => ({
    [GEAR]: 6,
    'vehicle.drs.available': during(at, 0.2, 1.8),
    'vehicle.drs.active': at >= 1.8 && at < 4.3 ? 1 : 0
  })),
  boost: shows(t('modules.library.strip.boost.name'), 3, 'vehicle.push_to_pass.active', {
    [GEAR]: 6
  }),
  heat: scene(t('modules.library.strip.overheat.name'), 3.4, (at) => ({
    'engine.water_temperature': during(at, 0.2, 3.2) ? 116 : 90
  })),
  pitnow: shows(t('modules.library.strip.pitNow.name'), 4, 'vehicle.fuel.pit_now'),
  penalty: shows(t('modules.library.strip.penalty.name'), 4, 'session.penalty.active'),
  rain: scene(t('modules.library.strip.rain.name'), 4, (at) => ({
    'environment.rain_level': during(at, 0.2, 3.8) * 40
  })),
  delta: scene(t('modules.library.strip.delta.name'), 6, (at) => ({
    'session.lap.valid': 1,
    'session.lap.delta_best': sway(at, 6) * 950
  })),
  badlap: scene(t('modules.library.strip.badLap.name'), 3, (at) => ({
    'session.lap.delta_best': 300,
    'session.lap.valid': at > 0.3 ? 0 : 1
  })),
  carOnLeft: shows(t('modules.library.scenes.carOnLeft'), 4, CAR_ON_LEFT),
  idle: {
    name: t('modules.library.groups.idle'),
    seconds: 5,
    values: () => ({}),
    idle: true
  },
  green: flagScene('green'),
  yellow: flagScene('yellow'),
  dyellow: flagScene('dyellow'),
  blue: flagScene('blue'),
  white: flagScene('white'),
  red: flagScene('red'),
  chequer: flagScene('chequer'),
  blackwhite: flagScene('blackwhite'),
  meatball: flagScene('meatball'),
  black: flagScene('black'),
  debris: flagScene('debris'),
  safetycar: flagScene('safetycar'),
  lastlap: flagScene('lastlap'),
  fullcourse: flagScene('fullcourse'),
  onetogreen: flagScene('onetogreen'),
  furled: flagScene('furled'),
  disqualified: flagScene('disqualified'),
  sectors: scene(flagName('sectors'), FLAG_SECONDS, (at) => ({
    'session.flag.sector_yellow': during(at, 0.2, 3.7),
    'session.flag.sector_2_yellow': during(at, 0.2, 3.7)
  }))
}
