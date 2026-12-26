import { held, phaseOf, SHIFT_PROGRESS, swing } from '../demo-values'
import { blocksSwapped } from '../flag-strip-art'
import {
  COVER,
  fade,
  gauge,
  layers,
  line,
  looped,
  motion,
  ramp,
  reads,
  run,
  solid,
  when,
  whenOn
} from '../layer-parts'
import { stripItem, type StripItem } from '../library-item'
import { LOW_FUEL_LAPS } from '../set-signs'
import { rowEnds, share, spread, wholeRow } from '../strip-moves'
import { revSteps, zoneColors } from './strip-parts'

const LIMITER = 'vehicle.pit_limiter'
const FUEL_LAPS = 'vehicle.fuel.laps_remaining'
const FUEL_LEVEL = 'vehicle.fuel.percent'
const ENERGY = 'vehicle.energy.percent'

export const PIT_ITEMS: readonly StripItem[] = [
  stripItem(
    'limiter',
    'pit',
    ({ info }, lamps) => ({
      effects: [
        looped('pit', 420, { id: 'Pit limiter', ...COVER, ...spread(lamps), ...whenOn(LIMITER) })
      ],
      sprites: [blocksSwapped('pit', lamps, 4, info, fade(info, 0.08))]
    }),
    held({ [LIMITER]: 1 })
  ),
  stripItem(
    'limiterEnds',
    'pit',
    (scheme, lamps) =>
      layers(
        revSteps(lamps, 'in', zoneColors(scheme)),
        solid(
          'Pit limiter',
          scheme.info,
          { blink_ms: 700 },
          COVER,
          rowEnds(lamps, share(lamps, 0.2)),
          whenOn(LIMITER)
        )
      ),
    (seconds) => ({ [LIMITER]: 1, [SHIFT_PROGRESS]: 32 + 6 * Math.sin(seconds * 5) })
  ),
  stripItem(
    'pitNow',
    'pit',
    ({ near }, lamps) =>
      layers(
        motion(
          'Pit now',
          'comet',
          near,
          750,
          { span: 7 },
          COVER,
          wholeRow(lamps),
          whenOn('vehicle.fuel.pit_now')
        )
      ),
    held({ 'vehicle.fuel.pit_now': 1 })
  ),
  stripItem(
    'pitBox',
    'pit',
    ({ ink }, lamps) =>
      layers(
        motion(
          'Pit box',
          'bounce',
          fade(ink, 0.7),
          2200,
          { span: 4 },
          COVER,
          wholeRow(lamps),
          whenOn('vehicle.in_pit_box')
        )
      ),
    held({ 'vehicle.in_pit_box': 1 })
  ),
  stripItem(
    'fuel',
    'pit',
    ({ ink, go, stop, hot }, lamps) =>
      layers(
        solid('Track', fade(ink, 0.05), wholeRow(lamps)),
        gauge(
          'Fuel',
          go,
          wholeRow(lamps),
          reads(FUEL_LEVEL, 0, 100),
          ramp([8, stop], [20, hot], [38, go])
        )
      ),
    (seconds) => ({ [FUEL_LEVEL]: 100 - phaseOf(seconds, 7) * 96 })
  ),
  stripItem(
    'lowFuel',
    'pit',
    ({ hot }, lamps) =>
      layers(
        motion(
          'Low fuel',
          'pulse',
          hot,
          1200,
          line(run(0, Math.min(3, lamps))),
          when(FUEL_LAPS, 'below', LOW_FUEL_LAPS)
        )
      ),
    held({ [FUEL_LAPS]: 1.4 })
  ),
  stripItem(
    'fuelLaps',
    'pit',
    ({ go, stop, hot }, lamps) =>
      layers(
        gauge(
          'Fuel laps',
          go,
          wholeRow(lamps),
          reads(FUEL_LAPS, 0, lamps),
          ramp([1, stop], [2.5, hot], [4, go])
        )
      ),
    (seconds) => ({ [FUEL_LAPS]: 14 - phaseOf(seconds, 7) * 13.6 })
  ),
  stripItem(
    'energy',
    'pit',
    ({ grip }, lamps) =>
      layers(
        solid('Track', fade(grip, 0.1), wholeRow(lamps)),
        gauge('Energy', grip, wholeRow(lamps), reads(ENERGY, 0, 100))
      ),
    (seconds) => ({ [ENERGY]: 20 + 76 * swing(seconds, 5) })
  )
]
