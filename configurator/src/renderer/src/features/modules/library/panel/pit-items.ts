import { held, phaseOf, swing } from '../demo-values'
import { ICON_ART, relettered } from '../icon-art'
import {
  COVER,
  fade,
  gauge,
  layers,
  looped,
  ramp,
  reads,
  solid,
  when,
  whenOn
} from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import { drawnRows, picture, type Rows } from '../picture-parts'
import { HOT_WATER, LOW_FUEL_LAPS } from '../set-signs'
import { area, box, breathingIcon, LARGE_DIGIT, shades } from './panel-parts'

const FUEL_LAPS = 'vehicle.fuel.laps_remaining'
const FUEL_LEVEL = 'vehicle.fuel.percent'
const WATER = 'engine.water_temperature'
const UPWARD = { inverted: true }
const ARROW: Rows = ['...XX...', '...XX...', '.XXXXXX.', '..XXXX..', '...XX...']

function arrowIntoBox(shift: number): string[] {
  return drawnRows(8, 8, (x, y) => {
    const wall = (x === 0 || x === 7) && y >= 3
    if (wall || y === 7) return 'W'
    return ARROW[y - shift + 1]?.[x] ?? '.'
  })
}

export const PIT_ITEMS: readonly PanelItem[] = [
  panelItem(
    'limiter',
    'pit',
    ({ info, ink }) => ({
      effects: [looped('pit', 800, { id: 'Pit limiter', ...whenOn('vehicle.pit_limiter') })],
      sprites: [
        picture('pit', [ICON_ART.pit, relettered(ICON_ART.pit, { X: 'x' })], {
          X: info,
          x: fade(info, 0.35),
          W: ink
        })
      ]
    }),
    held({ 'vehicle.pit_limiter': 1 })
  ),
  panelItem(
    'pitNow',
    'pit',
    ({ near, ink }) => ({
      effects: [
        looped('pitnow', 170, { id: 'Pit now', ...COVER, ...whenOn('vehicle.fuel.pit_now') })
      ],
      sprites: [
        picture('pitnow', [0, 1, 2, 3].map(arrowIntoBox), { X: near, W: fade(ink, 0.8) })
      ]
    }),
    held({ 'vehicle.fuel.pit_now': 1 })
  ),
  panelItem(
    'pitBox',
    'pit',
    ({ ink }) =>
      breathingIcon(
        { id: 'Pit box', icon: 'wrench', inks: shades(ink), speedMs: 900, low: 0.3 },
        whenOn('vehicle.in_pit_box')
      ),
    held({ 'vehicle.in_pit_box': 1 })
  ),
  panelItem(
    'lowFuel',
    'pit',
    ({ hot }) =>
      breathingIcon(
        { id: 'Low fuel', icon: 'fuel', inks: shades(hot), speedMs: 800, low: 0.3 },
        when(FUEL_LAPS, 'below', LOW_FUEL_LAPS)
      ),
    held({ [FUEL_LAPS]: 1.4 })
  ),
  panelItem(
    'tank',
    'pit',
    ({ ink, go, stop, hot }) => {
      const walls = area(
        (x, y) =>
          ((x === 1 || x === 6) && y >= 1) ||
          (y === 7 && x >= 1 && x <= 6) ||
          (y === 0 && x >= 2 && x <= 3)
      )
      return layers(
        solid('Tank', fade(ink, 0.35), walls),
        gauge(
          'Fuel',
          go,
          box(2, 1, 5, 6),
          reads(FUEL_LEVEL, 0, 100),
          UPWARD,
          ramp([8, stop], [20, hot], [38, go])
        )
      )
    },
    (seconds) => ({ [FUEL_LEVEL]: 100 - phaseOf(seconds, 7) * 96 })
  ),
  panelItem(
    'fuelLaps',
    'pit',
    ({ go, stop, hot }) =>
      layers({
        type: 'text',
        id: 'Fuel laps',
        font: LARGE_DIGIT,
        color: go,
        source: { binding: FUEL_LAPS },
        ...when(FUEL_LAPS, 'below', 9.5),
        color_rules: [
          { op: 'below', value: 1.5, color: stop },
          { op: 'below', value: 3.5, color: hot }
        ]
      }),
    (seconds) => ({ [FUEL_LAPS]: 9 - Math.floor(phaseOf(seconds, 9) * 9) })
  ),
  panelItem(
    'battery',
    'pit',
    ({ ink, grip, stop }) => {
      const walls = area(
        (x, y) =>
          (x >= 1 && x <= 6 && (y === 1 || y === 7)) ||
          ((x === 1 || x === 6) && y >= 1) ||
          (y === 0 && (x === 3 || x === 4))
      )
      return layers(
        solid('Battery', fade(ink, 0.45), walls),
        gauge(
          'Energy',
          grip,
          box(2, 2, 5, 6),
          reads('vehicle.energy.percent', 0, 100),
          UPWARD,
          ramp([12, stop], [30, grip])
        )
      )
    },
    (seconds) => ({ 'vehicle.energy.percent': 4 + 94 * swing(seconds, 6) })
  ),
  panelItem(
    'overheat',
    'pit',
    ({ stop, ink }) =>
      breathingIcon(
        {
          id: 'Overheat',
          icon: 'heat',
          inks: { X: stop, W: fade(ink, 0.7) },
          speedMs: 500,
          low: 0.35
        },
        when(WATER, 'at_or_above', HOT_WATER)
      ),
    held({ [WATER]: 116 })
  )
]
