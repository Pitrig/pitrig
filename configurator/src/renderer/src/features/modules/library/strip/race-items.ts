import type { LedEffect } from '@shared/configuration-schema'
import { FLAG_COLORS } from '../color-schemes'
import {
  changed,
  held,
  phaseOf,
  pulsed,
  sectorTimesAt,
  sway,
  swing,
  turned
} from '../demo-values'
import { blocksSwapped, rowThirds } from '../flag-strip-art'
import {
  BLACK,
  COVER,
  fade,
  gauge,
  layers,
  line,
  looped,
  motion,
  reads,
  repaints,
  run,
  solid,
  when,
  whenever,
  whenOn
} from '../layer-parts'
import { stripItem, type StripItem } from '../library-item'
import type { Scheme } from '../color-schemes'
import { rowEnds, share, wholeRow } from '../strip-moves'
import { fromCentre, halfOf, leftHalf, movingDot, rightHalf } from './strip-parts'

const DELTA = 'session.lap.delta_best'
const BEHIND = 'session.gap_behind'
const AHEAD = 'session.gap_ahead'
const PLACES = 'session.positions_gained'
const LAPS_LEFT = 'session.laps_remaining'
const PENALTY = 'session.penalty.active'
const BEST_LAP = 'session.lap.best_time'
const BEST_LAP_MS = 5000
const PENALTY_LAMPS = 4
const NEAR_SECONDS = 3

function centreMark({ ink }: Scheme, lamps: number): LedEffect {
  return solid('Centre', fade(ink, 0.25), line(run(halfOf(lamps) - 1, 2)))
}

function cutBy(id: string, binding: string, where: LedEffect): LedEffect {
  const close = when(binding, 'below', NEAR_SECONDS)
  return gauge(id, BLACK, where, reads(binding, 0, NEAR_SECONDS), close)
}

export const RACE_ITEMS: readonly StripItem[] = [
  stripItem(
    'delta',
    'race',
    (scheme, lamps) => {
      const faster = when(DELTA, 'below', 0)
      return layers(
        centreMark(scheme, lamps),
        solid('Faster', scheme.go, rightHalf(lamps), faster),
        gauge('Faster cut', BLACK, rightHalf(lamps, true), reads(DELTA, -1000, 0), faster),
        gauge(
          'Slower',
          scheme.stop,
          leftHalf(lamps, true),
          reads(DELTA, 0, 1000),
          when(DELTA, 'above', 0)
        )
      )
    },
    (seconds) => ({ [DELTA]: sway(seconds, 6) * 950 })
  ),
  stripItem(
    'sectorTimes',
    'race',
    ({ ink, best, go, warn, stop }, lamps) =>
      layers(
        ...rowThirds(lamps).map((zone, sector) =>
          solid(
            `Sector ${sector + 1}`,
            fade(ink, 0.08),
            zone,
            { gate: 'always' },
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
  stripItem(
    'behind',
    'race',
    ({ warn, stop, hot }, lamps) =>
      layers(
        solid(
          'Behind',
          warn,
          wholeRow(lamps),
          when(BEHIND, 'below', NEAR_SECONDS),
          repaints(BEHIND, ['below', 1, stop], ['below', 2, hot])
        ),
        cutBy('Behind cut', BEHIND, line(run(0, lamps, true)))
      ),
    (seconds) => ({ [BEHIND]: 0.25 + 2.9 * swing(seconds + 3, 6) })
  ),
  stripItem(
    'gaps',
    'race',
    ({ stop, go }, lamps) =>
      layers(
        solid('Behind', stop, leftHalf(lamps), when(BEHIND, 'below', NEAR_SECONDS)),
        cutBy('Behind cut', BEHIND, leftHalf(lamps, true)),
        solid('Ahead', go, rightHalf(lamps), when(AHEAD, 'below', NEAR_SECONDS)),
        cutBy('Ahead cut', AHEAD, rightHalf(lamps))
      ),
    (seconds) => ({
      [BEHIND]: 0.3 + 2.6 * swing(seconds, 6),
      [AHEAD]: 0.3 + 2.6 * swing(seconds + 2.4, 5)
    })
  ),
  stripItem(
    'places',
    'race',
    (scheme, lamps) =>
      layers(
        centreMark(scheme, lamps),
        ...fromCentre(lamps, 'Places', PLACES, halfOf(lamps), scheme.go, scheme.stop)
      ),
    (seconds) => ({ [PLACES]: turned([0, 1, 2, 4, 3, 0, -1, -3], 0.8, seconds) })
  ),
  stripItem(
    'onLap',
    'race',
    ({ ink }, lamps) =>
      layers(
        ...movingDot(lamps, {
          id: 'On lap',
          binding: 'track.position',
          range: [0, 1],
          color: ink,
          base: fade(ink, 0.09),
          tail: 2
        })
      ),
    (seconds) => ({ 'track.position': phaseOf(seconds, 7) })
  ),
  stripItem(
    'lapsLeft',
    'race',
    ({ ink }, lamps) =>
      layers(gauge('Laps left', ink, wholeRow(lamps), reads(LAPS_LEFT, 0, lamps))),
    (seconds) => ({ [LAPS_LEFT]: 14 - Math.floor(phaseOf(seconds, 9) * 14) })
  ),
  stripItem(
    'bestLap',
    'race',
    ({ best, ink }, lamps) => {
      const fires = whenever(BEST_LAP, 'decreased', BEST_LAP_MS)
      const where = wholeRow(lamps)
      const comet = { span: Math.min(6, share(lamps, 0.4)), mirrored: true }
      return layers(
        motion('Best lap', 'comet', best, 700, comet, COVER, where, fires),
        motion('Best sparks', 'sparkle', ink, 260, { span: 2 }, where, fires)
      )
    },
    changed(BEST_LAP, 92400, 91800, 6),
    { changes: true }
  ),
  stripItem(
    'penalty',
    'race',
    (_scheme, lamps) => ({
      effects: [
        looped('penalty', 420, {
          id: 'Penalty',
          ...rowEnds(lamps, Math.min(PENALTY_LAMPS, share(lamps, 0.25))),
          ...whenOn(PENALTY)
        })
      ],
      sprites: [
        blocksSwapped('penalty', PENALTY_LAMPS, 2, FLAG_COLORS.orange, FLAG_COLORS.white)
      ]
    }),
    pulsed(PENALTY, 5, 0.86)
  ),
  stripItem(
    'badLap',
    'race',
    ({ stop }, lamps) =>
      layers(
        solid('Lap invalid', stop, rowEnds(lamps, 2), when('session.lap.valid', 'equal', 0))
      ),
    held({ 'session.lap.valid': 0 })
  )
]
