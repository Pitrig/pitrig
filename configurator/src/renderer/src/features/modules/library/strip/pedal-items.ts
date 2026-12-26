import { clamp, held, pedalsAt, phaseOf, sway, swing, turboAt } from '../demo-values'
import { fade, gauge, layers, line, motion, ramp, reads, run, solid, when } from '../layer-parts'
import { stripItem, type StripItem } from '../library-item'
import { HOT_WATER } from '../set-signs'
import { rowEnds, share, wholeRow } from '../strip-moves'
import { fromCentre, halfOf, movingDot, rightHalf } from './strip-parts'

const WATER = 'engine.water_temperature'
const FORCE = 'motion.g_force_lateral'

export const PEDAL_ITEMS: readonly StripItem[] = [
  stripItem(
    'throttle',
    'pedals',
    ({ go }, lamps) =>
      layers(
        solid('Track', fade(go, 0.13), wholeRow(lamps)),
        gauge('Throttle', go, wholeRow(lamps), reads('vehicle.throttle', 0, 100))
      ),
    (seconds) => ({ 'vehicle.throttle': swing(seconds, 3.4) * 100 })
  ),
  stripItem(
    'brake',
    'pedals',
    ({ stop, hot }, lamps) =>
      layers(
        solid('Track', fade(stop, 0.13), wholeRow(lamps)),
        gauge(
          'Brake',
          stop,
          wholeRow(lamps),
          reads('vehicle.brake', 0, 100),
          ramp([0, hot], [70, stop])
        )
      ),
    (seconds) => ({ 'vehicle.brake': clamp(1.25 - phaseOf(seconds, 3) * 1.6) * 100 })
  ),
  stripItem(
    'both',
    'pedals',
    ({ stop, go }, lamps) =>
      layers(
        gauge('Brake', stop, line(run(0, halfOf(lamps), true)), reads('vehicle.brake', 0, 100)),
        gauge('Throttle', go, rightHalf(lamps), reads('vehicle.throttle', 0, 100))
      ),
    pedalsAt
  ),
  stripItem(
    'clutch',
    'pedals',
    ({ grip }, lamps) =>
      layers(
        gauge('Clutch', grip, wholeRow(lamps), reads('vehicle.clutch', 0, 100), {
          mirrored: true,
          inverted: true
        })
      ),
    (seconds) => ({ 'vehicle.clutch': clamp(1.3 - phaseOf(seconds, 3.2) * 1.7) * 100 })
  ),
  stripItem(
    'handbrake',
    'pedals',
    ({ near }, lamps) =>
      layers(
        gauge('Handbrake', near, wholeRow(lamps), reads('vehicle.handbrake', 0, 100), {
          mirrored: true
        })
      ),
    (seconds) => ({ 'vehicle.handbrake': clamp(sway(seconds, 2.6) * 1.5) * 100 })
  ),
  stripItem(
    'turbo',
    'pedals',
    ({ grip, info, ink }, lamps) =>
      layers(
        gauge(
          'Turbo',
          grip,
          wholeRow(lamps),
          reads('engine.turbo_level', 0, 100),
          ramp([0, fade(info, 0.7)], [60, grip], [100, ink])
        )
      ),
    turboAt
  ),
  stripItem(
    'steering',
    'pedals',
    ({ ink, info }, lamps) =>
      layers(
        ...movingDot(lamps, {
          id: 'Steering',
          binding: 'vehicle.steering',
          range: [-1, 1],
          color: ink,
          base: fade(info, 0.14),
          tail: 2
        })
      ),
    (seconds) => ({ 'vehicle.steering': sway(seconds, 4) * 0.9 })
  ),
  stripItem(
    'gForce',
    'pedals',
    ({ grip }, lamps) => layers(...fromCentre(lamps, 'G', FORCE, 2.5, grip, grip)),
    (seconds) => ({ [FORCE]: sway(seconds, 4.4) * 2.4 })
  ),
  stripItem(
    'overheat',
    'pedals',
    ({ stop }, lamps) =>
      layers(
        motion(
          'Overheat',
          'pulse',
          stop,
          1200,
          rowEnds(lamps, share(lamps, 0.25)),
          when(WATER, 'at_or_above', HOT_WATER)
        )
      ),
    held({ [WATER]: 116 })
  )
]
