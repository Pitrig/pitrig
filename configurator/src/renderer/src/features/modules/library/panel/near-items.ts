import { held, turned, turnSignalsAt } from '../demo-values'
import { ICON_ART, mirroredRows, relettered } from '../icon-art'
import { COVER, fade, looped, mix, still, when, whenOn } from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import { drawnRows, picture, shaded, type Rows } from '../picture-parts'
import { wrapped } from '../look-moves'

const RAIN = 'environment.rain_level'
const WEATHER = 'environment.weather_code'
const BEAM = 'vehicle.lights.beam'
const DROPS_FROM = [0, 9, 4, 13, 7, 2, 11, 5] as const

function runningArrow(rows: Rows, rightward: boolean): string[][] {
  return [0, 1, 2, 3].map((frame) =>
    drawnRows(8, 8, (x, y) => {
      if (rows[y]?.[x] !== 'X') return '.'
      return ((rightward ? x : 7 - x) + 8 - frame * 2) % 8 < 4 ? 'X' : 'x'
    })
  )
}

const MOON: Rows = [
  '..SSS...', '.SS.....', 'SS......', 'SS......',
  'SS......', 'SSS...S.', '.SSSSS..', '..SSS...'
]

function underCloud(...rows: Rows): string[] {
  return [...ICON_ART.cloud.slice(0, 5), ...rows]
}

const WEATHER_FRAMES: readonly Rows[] = [
  relettered(ICON_ART.sun, { X: 'S' }),
  MOON,
  underCloud('........', '..B..B..', '........'),
  underCloud('.B...B..', '........', '...B...B'),
  underCloud('B..B..B.', '.B..B..B', 'B..B..B.'),
  underCloud('B.B.B.B.', '.B.B.B.B', 'B.B.B.B.'),
  underCloud('...SS...', '..SSS...', '...S....'),
  ICON_ART.cloud,
  ICON_ART.cloud,
  ICON_ART.cloud,
  ICON_ART.cloud
]

export const NEAR_ITEMS: readonly PanelItem[] = [
  panelItem(
    'turns',
    'near',
    ({ hot }) => {
      const inks = { X: hot, x: fade(hot, 0.3) }
      return {
        effects: [
          looped('turnl', 130, {
            id: 'Turn left',
            ...COVER,
            ...whenOn('vehicle.lights.turn_left')
          }),
          looped('turnr', 130, {
            id: 'Turn right',
            ...COVER,
            ...whenOn('vehicle.lights.turn_right')
          })
        ],
        sprites: [
          picture('turnl', runningArrow(ICON_ART.left, false), inks),
          picture('turnr', runningArrow(mirroredRows(ICON_ART.left), true), inks)
        ]
      }
    },
    turnSignalsAt
  ),
  panelItem(
    'rain',
    'near',
    ({ info, ink }) => ({
      effects: [looped('rain', 95, { id: 'Rain', ...COVER, ...when(RAIN, 'above', 0) })],
      sprites: [
        shaded(
          {
            id: 'rain',
            width: 8,
            height: 8,
            frames: 16,
            colors: [fade(info, 0.06), info, mix(info, ink, 0.8)]
          },
          (x, y, _phase, frame) => {
            const behind = wrapped(frame + (DROPS_FROM[x] ?? 0) - y, 16)
            return behind < 4 ? 1 - behind * 0.27 : 0
          }
        )
      ]
    }),
    held({ [RAIN]: 40 })
  ),
  panelItem(
    'weather',
    'near',
    ({ warn, ink, info }) => ({
      effects: [still('weather', { id: 'Weather', source: { binding: WEATHER } })],
      sprites: [
        picture('weather', WEATHER_FRAMES, { S: warn, X: fade(ink, 0.75), B: info })
      ]
    }),
    (seconds) => ({ [WEATHER]: turned([0, 7, 2, 4, 6, 1], 1.2, seconds) })
  ),
  panelItem(
    'lights',
    'near',
    ({ go, info }) => ({
      effects: [
        still('beam', {
          id: 'Headlights',
          ...COVER,
          ...when(BEAM, 'at_or_above', 1),
          color_rules: [{ op: 'equal', value: 2, color: info }]
        })
      ],
      sprites: [picture('beam', [ICON_ART.beam], { X: go, C: go })]
    }),
    (seconds) => ({ [BEAM]: turned([1, 1, 2, 2, 0], 1, seconds) })
  )
]
