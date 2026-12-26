import type { LedEffect } from '@shared/configuration-schema'
import { FIXED_COLORS } from '../color-schemes'
import { clamp, pulse, swing, turned } from '../demo-values'
import { fade, gauge, layers, ramp, reads, repaints, solid } from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import type { DemoValues } from '../library-types'
import { area, box, carBody, eachWheel, wheelBox, WHEELS, type Wheel } from './panel-parts'

export const GLOWING_DISC: LedEffect = ramp(
  [0.2, FIXED_COLORS.ember],
  [1, FIXED_COLORS.disc],
  [1.5, FIXED_COLORS.glow],
  [2, FIXED_COLORS.heat]
)
export const HOT_DISC = FIXED_COLORS.disc

export function gradeOf(part: 'tyre' | 'brake', wheel: Wheel): LedEffect {
  return reads(`${part}.${wheel}.temperature_grade`, -100, 0)
}

export function gradesAt(
  part: 'tyre' | 'brake',
  gradeAt: (index: number) => number,
  wheels: readonly Wheel[] = WHEELS
): DemoValues {
  return Object.fromEntries(
    wheels.map((wheel, index) => [`${part}.${wheel}.temperature_grade`, gradeAt(index)])
  )
}

const DAMAGED = [
  ['front', (x, y) => (y === 0 && x > 1 && x < 6) || (y === 1 && x > 0 && x < 7)],
  ['rear', (x, y) => (y === 7 && x > 1 && x < 6) || (y === 6 && x > 0 && x < 7)],
  ['left', (x, y) => (x === 1 || x === 2) && y > 1 && y < 6],
  ['right', (x, y) => (x === 5 || x === 6) && y > 1 && y < 6]
] as const satisfies readonly [string, (x: number, y: number) => boolean][]

const DAMAGE_STEPS = [
  [0, 0, 0, 0],
  [1, 0, 0, 0],
  [1, 0, 1, 0],
  [2, 0, 1, 0],
  [2, 0, 1, 1]
] as const

export const TYRE_ITEMS: readonly PanelItem[] = [
  panelItem(
    'tyreTemp',
    'tyres',
    ({ go, cold, stop }) =>
      layers(
        carBody(),
        ...eachWheel((wheel, x, y) =>
          gauge(
            `Tyre ${wheel}`,
            go,
            wheelBox(x, y),
            gradeOf('tyre', wheel),
            ramp([0.2, cold], [0.7, go], [1.3, go], [1.8, stop])
          )
        )
      ),
    (seconds) => gradesAt('tyre', (at) => clamp(swing(seconds + at * 0.7, 8) * 2, 0.02, 2))
  ),
  panelItem(
    'brakeTemp',
    'tyres',
    () =>
      layers(
        carBody(),
        ...eachWheel((wheel, x, y) =>
          gauge(
            `Brake ${wheel}`,
            HOT_DISC,
            wheelBox(x, y),
            gradeOf('brake', wheel),
            GLOWING_DISC
          )
        )
      ),
    (seconds) =>
      gradesAt('brake', (at) =>
        clamp(swing(seconds + (at % 2) * 0.3, 6) * (at > 1 ? 1.4 : 2.1), 0.02, 2)
      )
  ),
  panelItem(
    'wheels',
    'tyres',
    ({ go, cold, stop }) =>
      layers(
        ...eachWheel((wheel, x, y) => [
          gauge(
            `Tyre ${wheel}`,
            go,
            wheelBox(x, y),
            gradeOf('tyre', wheel),
            ramp(
              [0.2, fade(cold, 0.6)],
              [0.7, fade(go, 0.6)],
              [1.3, fade(go, 0.6)],
              [1.8, fade(stop, 0.7)]
            )
          ),
          gauge(
            `Disc ${wheel}`,
            HOT_DISC,
            box(x + 1, y + 1, x + 1, y + 1),
            gradeOf('brake', wheel),
            GLOWING_DISC
          )
        ]).flat()
      ),
    (seconds) => ({
      ...gradesAt('tyre', (at) => 0.3 + 1.2 * swing(seconds + at, 9)),
      ...gradesAt('brake', (at) => clamp(swing(seconds + (at % 2) * 0.3, 5) * 2.1, 0.02, 2))
    })
  ),
  panelItem(
    'damage',
    'tyres',
    ({ stop, hot }) =>
      layers(
        ...DAMAGED.map(([side, holds]) =>
          solid(
            `Damage ${side}`,
            FIXED_COLORS.tyre,
            area(holds),
            repaints(
              `vehicle.damage.${side}_grade`,
              ['at_or_above', 2, stop],
              ['at_or_above', 1, hot]
            )
          )
        )
      ),
    (seconds) => {
      const grades = turned(DAMAGE_STEPS, 1.2, seconds)
      return Object.fromEntries(
        DAMAGED.map(([side], at) => [`vehicle.damage.${side}_grade`, grades[at] ?? 0])
      )
    }
  ),
  panelItem(
    'puncture',
    'tyres',
    ({ stop }) =>
      layers(
        carBody(),
        ...eachWheel((wheel, x, y) =>
          solid(
            `Flat ${wheel}`,
            FIXED_COLORS.shut,
            wheelBox(x, y),
            repaints(`tyre.${wheel}.punctured`, ['equal', 1, stop, 400])
          )
        )
      ),
    (seconds) => ({
      ...Object.fromEntries(WHEELS.map((wheel) => [`tyre.${wheel}.punctured`, 0])),
      'tyre.rear_left.punctured': pulse(seconds, 5, 0.85)
    })
  )
]
