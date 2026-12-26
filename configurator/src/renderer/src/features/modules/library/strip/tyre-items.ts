import { clamp, pulse, swing } from '../demo-values'
import { gauge, layers, ramp, solid, whenOn } from '../layer-parts'
import { stripItem, type StripItem } from '../library-item'
import { gradeOf, gradesAt, GLOWING_DISC } from '../panel/tyre-items'
import { eachWheelZone, WHEEL_ORDER } from './strip-parts'

export const TYRE_ITEMS: readonly StripItem[] = [
  stripItem(
    'tyreTemp',
    'tyres',
    ({ go, cold, stop }, lamps) =>
      layers(
        ...eachWheelZone(lamps, (wheel, zone) =>
          gauge(
            `Tyre ${wheel}`,
            go,
            zone,
            gradeOf('tyre', wheel),
            ramp([0.2, cold], [0.7, go], [1.3, go], [1.8, stop])
          )
        )
      ),
    (seconds) =>
      gradesAt(
        'tyre',
        (at) => clamp(swing(seconds + at * 0.7, 8) * 2, 0.02, 2),
        WHEEL_ORDER
      )
  ),
  stripItem(
    'brakeTemp',
    'tyres',
    ({ stop }, lamps) =>
      layers(
        ...eachWheelZone(lamps, (wheel, zone) =>
          gauge(`Brake ${wheel}`, stop, zone, gradeOf('brake', wheel), GLOWING_DISC)
        )
      ),
    (seconds) =>
      gradesAt(
        'brake',
        (at) => {
          const heat = swing(seconds + (at % 3) * 0.3, 6) * (at === 1 || at === 2 ? 1.5 : 2.1)
          return clamp(heat, 0.02, 2)
        },
        WHEEL_ORDER
      )
  ),
  stripItem(
    'puncture',
    'tyres',
    ({ stop }, lamps) =>
      layers(
        ...eachWheelZone(lamps, (wheel, zone) =>
          solid(`Flat ${wheel}`, stop, { blink_ms: 400 }, zone, whenOn(`tyre.${wheel}.punctured`))
        )
      ),
    (seconds) => ({ 'tyre.rear_left.punctured': pulse(seconds, 5, 0.85) })
  )
]
