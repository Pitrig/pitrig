import { held, pulsed, turnSignalsAt } from '../demo-values'
import { fade, layers, line, motion, run, solid, when, whenOn } from '../layer-parts'
import { stripItem, type StripItem } from '../library-item'
import { rowEnds, share, wholeRow } from '../strip-moves'

const RAIN = 'environment.rain_level'
const FLASHING = 'vehicle.lights.flashing'

export const NEAR_ITEMS: readonly StripItem[] = [
  stripItem(
    'turns',
    'near',
    ({ hot }, lamps) => {
      const size = share(lamps, 0.4)
      const left = line(run(0, size, true))
      const right = line(run(lamps - size, size))
      return layers(
        motion('Turn left', 'wipe', hot, 700, left, whenOn('vehicle.lights.turn_left')),
        motion('Turn right', 'wipe', hot, 700, right, whenOn('vehicle.lights.turn_right'))
      )
    },
    turnSignalsAt
  ),
  stripItem(
    'rain',
    'near',
    ({ info, grip }, lamps) => {
      const raining = when(RAIN, 'above', 0)
      return layers(
        solid('Wet', fade(info, 0.08), wholeRow(lamps), raining),
        motion('Rain', 'sparkle', grip, 340, { span: 3 }, wholeRow(lamps), raining)
      )
    },
    held({ [RAIN]: 40 })
  ),
  stripItem(
    'headlightFlash',
    'near',
    ({ ink }, lamps) =>
      layers(
        motion(
          'Headlight flash',
          'strobe',
          ink,
          400,
          rowEnds(lamps, share(lamps, 0.25)),
          whenOn(FLASHING)
        )
      ),
    pulsed(FLASHING, 3, 0.6)
  )
]
