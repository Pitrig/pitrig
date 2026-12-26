import type { LedEvent, RgbColor } from '@shared/configuration-schema'
import { FIXED_COLORS, type Scheme } from '../color-schemes'
import { changed, clamp, held } from '../demo-values'
import { ICON_ART } from '../icon-art'
import { BLACK, COVER, looped, whenever } from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import type { LayerParts } from '../library-types'
import { drawnRows, picture, shaded, wave, type Rows } from '../picture-parts'
import { breathingIcon, shades } from './panel-parts'

const PLACE = 'session.position'
const BEST_LAP = 'session.lap.best_time'
const INCIDENTS = 'session.incidents'
const FINISHED = 'session.finished'
const SIDE = 8
const FRAMES = 8
const RING_FRAMES = 12
const PODIUM = 3
const SHOWN_MS = 3000
const BEST_LAP_MS = 5000

interface PlaceArrow {
  id: string
  rows: Rows
  color: RgbColor
  event: LedEvent
  way: 1 | -1
}

function placeArrow({ id, rows, color, event, way }: PlaceArrow): LayerParts {
  const sprite = id.toLowerCase().replaceAll(' ', '-')
  const shape = { id: sprite, width: SIDE, height: SIDE, frames: FRAMES, colors: color }
  return {
    effects: [looped(sprite, 90, { id, ...COVER, ...whenever(PLACE, event, SHOWN_MS) })],
    sprites: [
      shaded(shape, (x, y, phase) =>
        rows[y]?.[x] === 'X' ? 0.25 + 0.75 * wave(y / SIDE + way * phase) : 0
      )
    ]
  }
}

function bestLap({ best, ink }: Scheme): LayerParts {
  const id = 'best-lap'
  const colors = [BLACK, best, ink]
  const shape = { id, width: SIDE, height: SIDE, frames: RING_FRAMES, colors }
  const fires = whenever(BEST_LAP, 'decreased', BEST_LAP_MS)
  return {
    effects: [looped(id, 85, { id: 'Best lap', ...COVER, ...fires })],
    sprites: [
      shaded(shape, (x, y, phase) => {
        const away = Math.abs(Math.hypot(x - 3.5, y - 3.5) - phase * 6.5)
        return clamp(1 - away / 1.5) * (1 - phase * 0.35) + 0.1
      })
    ]
  }
}

function cup(): LayerParts {
  const frames = Array.from({ length: FRAMES }, (_, frame) =>
    drawnRows(SIDE, SIDE, (x, y) => {
      const letter = ICON_ART.cup[y]?.[x] ?? '.'
      return letter === 'X' && Math.abs(x + y - frame * 2) < 2 ? 'W' : letter
    })
  )
  return {
    effects: [
      looped('cup', 130, {
        id: 'Trophy',
        ...COVER,
        gate: 'conditions',
        condition_source: { binding: FINISHED },
        condition_match: 'all',
        conditions: [
          { op: 'equal', value: 1 },
          { binding: PLACE, op: 'at_or_below', value: PODIUM }
        ]
      })
    ],
    sprites: [picture('cup', frames, { X: FIXED_COLORS.cup, W: FIXED_COLORS.gleam })]
  }
}

export const EVENT_ITEMS: readonly PanelItem[] = [
  panelItem(
    'placeWon',
    'race',
    ({ go }) =>
      placeArrow({
        id: 'Place won',
        rows: ICON_ART.up,
        color: go,
        event: 'decreased',
        way: 1
      }),
    changed(PLACE, 5, 4, 5),
    { changes: true }
  ),
  panelItem(
    'placeLost',
    'race',
    ({ stop }) =>
      placeArrow({
        id: 'Place lost',
        rows: [...ICON_ART.up].reverse(),
        color: stop,
        event: 'increased',
        way: -1
      }),
    changed(PLACE, 4, 5, 5),
    { changes: true }
  ),
  panelItem('bestLap', 'race', bestLap, changed(BEST_LAP, 92400, 91800, 6), { changes: true }),
  panelItem(
    'incident',
    'race',
    ({ stop }) =>
      breathingIcon(
        { id: 'Incident', icon: 'cross', inks: shades(stop), speedMs: 260, low: 0.3 },
        whenever(INCIDENTS, 'increased', SHOWN_MS)
      ),
    changed(INCIDENTS, 2, 3, 5),
    { changes: true }
  ),
  panelItem('finish', 'race', cup, held({ [FINISHED]: 1, [PLACE]: 1 }))
]
