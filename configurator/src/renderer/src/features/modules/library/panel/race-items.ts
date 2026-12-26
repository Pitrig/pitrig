import { FIXED_COLORS, FLAG_COLORS, type Scheme } from '../color-schemes'
import { GEAR, held, phaseOf, pulse, sectorTimesAt, sway, turned } from '../demo-values'
import { fade, layers, repaints, solid, still, when, whenOn } from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import type { LayerParts } from '../library-types'
import { drawnRows, picture } from '../picture-parts'
import {
  area,
  box,
  breathingIcon,
  LARGE_DIGIT,
  SECTOR_COLUMNS,
  SMALL_DIGIT,
  smallGear
} from './panel-parts'

const DELTA = 'session.lap.delta_best'
const PLACE = 'session.position'
const PENALTY = 'session.penalty.active'
const FRAMES = 16
const { gold, silver, bronze } = FIXED_COLORS

function deltaLetter(frame: number, x: number, y: number): string {
  const faster = frame < FRAMES / 2
  const reach = (faster ? FRAMES / 2 - frame : frame - FRAMES / 2 + 1) / 2
  const out = faster ? x - 4 : 3 - x
  const centre = x === 3 || x === 4 ? 'c' : '.'
  const lit = reach - out
  if (out < 0 || y < 2 || y > 5 || lit <= 0) return centre
  const letter = faster ? 'g' : 'r'
  return lit >= 1 ? letter.toUpperCase() : letter
}

function deltaBar({ go, stop, ink }: Scheme): LayerParts {
  const frames = Array.from({ length: FRAMES }, (_, frame) =>
    drawnRows(8, 8, (x, y) => deltaLetter(frame, x, y))
  )
  return {
    effects: [
      still('delta', {
        id: 'Delta',
        source: { binding: DELTA },
        minimum: -1000,
        maximum: 1000,
        sprite_scaled: true
      })
    ],
    sprites: [
      picture('delta', frames, {
        G: go,
        g: fade(go, 0.45),
        R: stop,
        r: fade(stop, 0.45),
        c: fade(ink, 0.12)
      })
    ]
  }
}

function framePath(): string[] {
  const ahead = (from: number, to: number): number[] =>
    Array.from({ length: to - from }, (_, step) => from + step)
  return [
    ...ahead(3, 8).map((x) => `${x} 0`),
    ...ahead(1, 8).map((y) => `7 ${y}`),
    ...ahead(1, 8).map((step) => `${7 - step} 7`),
    ...ahead(1, 7).map((step) => `0 ${7 - step}`),
    '0 0',
    '1 0',
    '2 0'
  ]
}

const LAP_PATH = framePath()
const LAP_TAIL = ['X', 'x', 'y'] as const

function lapDot({ ink }: Scheme): LayerParts {
  const frames = Array.from({ length: FRAMES }, (_, frame) => {
    const head = Math.round((frame / FRAMES) * LAP_PATH.length)
    return drawnRows(8, 8, (x, y) => {
      const at = LAP_PATH.indexOf(`${x} ${y}`)
      if (at < 0) return '.'
      return LAP_TAIL[(head - at + LAP_PATH.length) % LAP_PATH.length] ?? 'd'
    })
  })
  return {
    effects: [
      still('onlap', {
        id: 'On lap',
        source: { binding: 'track.position' },
        minimum: 0,
        maximum: 1,
        sprite_scaled: true
      }),
      {
        type: 'text',
        id: 'Position',
        font: SMALL_DIGIT,
        color: ink,
        source: { binding: PLACE },
        ...box(1, 1, 6, 6)
      }
    ],
    sprites: [
      picture('onlap', frames, {
        X: ink,
        x: fade(ink, 0.5),
        y: fade(ink, 0.25),
        d: fade(ink, 0.1)
      })
    ]
  }
}

function atCorner(x: number, y: number): boolean {
  const across = Math.min(x, 7 - x)
  const down = Math.min(y, 7 - y)
  return Math.min(across, down) === 0 && Math.max(across, down) < 2
}

export const RACE_ITEMS: readonly PanelItem[] = [
  panelItem(
    'sectorTimes',
    'race',
    ({ ink, best, go, warn, stop }) =>
      layers(
        ...SECTOR_COLUMNS.map(([first, last], sector) =>
          solid(
            `Sector ${sector + 1}`,
            fade(ink, 0.08),
            box(first, 0, last, 7),
            repaints(
              `session.sector.${sector + 1}_status`,
              ['equal', 3, best],
              ['equal', 2, go],
              ['equal', 1, warn],
              ['equal', 4, stop]
            )
          )
        )
      ),
    sectorTimesAt
  ),
  panelItem('delta', 'race', deltaBar, (seconds) => ({ [DELTA]: sway(seconds, 6) * 990 })),
  panelItem(
    'place',
    'race',
    ({ ink }) =>
      layers({
        type: 'text',
        id: 'Position',
        font: LARGE_DIGIT,
        color: ink,
        speed_ms: 110,
        source: { binding: PLACE },
        ...repaints(PLACE, ['equal', 1, gold], ['equal', 2, silver], ['equal', 3, bronze])
      }),
    (seconds) => ({ [PLACE]: turned([6, 5, 4, 3, 2, 1], 1, seconds) })
  ),
  panelItem(
    'badLap',
    'race',
    (scheme) =>
      layers(
        smallGear(scheme),
        solid('Lap invalid', scheme.stop, area(atCorner), when('session.lap.valid', 'equal', 0))
      ),
    held({ 'session.lap.valid': 0, [GEAR]: 4 })
  ),
  panelItem(
    'penalty',
    'race',
    () =>
      breathingIcon(
        {
          id: 'Penalty',
          icon: 'warn',
          inks: { X: FLAG_COLORS.orange, W: FLAG_COLORS.white },
          speedMs: 420,
          low: 0.3
        },
        whenOn(PENALTY)
      ),
    (seconds) => ({ [PENALTY]: pulse(seconds, 5, 0.88), [GEAR]: 4 })
  ),
  panelItem('onLap', 'race', lapDot, (seconds) => ({
    'track.position': phaseOf(seconds, 7),
    [PLACE]: 3
  }))
]
