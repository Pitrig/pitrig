import {
  clamp,
  GEAR,
  gearsAt,
  pedalsAt,
  SHIFT_PERCENT,
  sway,
  turboAt
} from '../demo-values'
import { BLACK, fade, gauge, layers, ramp, reads, solid, when } from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import { box, gearDigit, LARGE_DIGIT, limitColors, SMALL_DIGIT } from './panel-parts'

const UPWARD = { inverted: true }

export const GEAR_ITEMS: readonly PanelItem[] = [
  panelItem(
    'gear',
    'gear',
    (scheme) => layers(gearDigit(scheme.ink, LARGE_DIGIT, limitColors(scheme))),
    gearsAt
  ),
  panelItem(
    'gearFlash',
    'gear',
    ({ ink, flash }) => {
      const limit = when(SHIFT_PERCENT, 'at_or_above', 100)
      const dark = { id: 'Gear dark', blink_ms: 160, ...limit }
      return layers(
        gearDigit(ink, LARGE_DIGIT),
        solid('Shift flash', flash, { blink_ms: 160 }, limit),
        gearDigit(BLACK, LARGE_DIGIT, dark)
      )
    },
    gearsAt
  )
]

export const PEDAL_ITEMS: readonly PanelItem[] = [
  panelItem(
    'gearPedals',
    'gear',
    ({ stop, go, ink }) =>
      layers(
        gauge('Brake', stop, box(0, 0, 0, 7), reads('vehicle.brake', 0, 100), UPWARD),
        gauge('Throttle', go, box(7, 0, 7, 7), reads('vehicle.throttle', 0, 100), UPWARD),
        gearDigit(ink, SMALL_DIGIT, box(1, 0, 6, 7))
      ),
    (seconds) => ({ [GEAR]: 3, ...pedalsAt(seconds) })
  ),
  panelItem(
    'pedals',
    'gear',
    ({ stop, grip, go }) =>
      layers(
        ...(
          [
            ['Brake', stop, 0, 'vehicle.brake'],
            ['Clutch', grip, 3, 'vehicle.clutch'],
            ['Throttle', go, 6, 'vehicle.throttle']
          ] as const
        ).flatMap(([id, color, x, binding]) => {
          const column = box(x, 0, x + 1, 7)
          return [
            solid(`${id} track`, fade(color, 0.1), column),
            gauge(id, color, column, reads(binding, 0, 100), UPWARD)
          ]
        })
      ),
    (seconds) => ({
      ...pedalsAt(seconds),
      'vehicle.clutch': clamp(sway(seconds, 2) * 1.2 - 0.4) * 100
    })
  ),
  panelItem(
    'turbo',
    'gear',
    ({ grip, info, ink }) =>
      layers(
        gauge(
          'Turbo',
          grip,
          box(1, 0, 6, 7),
          reads('engine.turbo_level', 0, 100),
          UPWARD,
          ramp([0, fade(info, 0.8)], [60, grip], [100, ink])
        )
      ),
    turboAt
  )
]
