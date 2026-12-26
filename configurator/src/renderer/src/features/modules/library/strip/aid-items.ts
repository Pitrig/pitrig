import { aidsAt, drsAt, held, pulsed, turned } from '../demo-values'
import { COVER, layers, line, motion, repaints, run, solid, when, whenOn } from '../layer-parts'
import { stripItem, type StripItem } from '../library-item'
import { rowEnds, share, wholeRow } from '../strip-moves'
import { eachWheelZone, WHEEL_ORDER } from './strip-parts'

const ABS = 'vehicle.aids.abs_active'
const TRACTION = 'vehicle.aids.traction_control_active'
const FLICKER = { span: 2, hold_ms: 200 }
const SLIPS = [
  [1, 0, 0, 0],
  [1, 0, 0, 1],
  [0, 0, 0, 0],
  [0, 2, 2, 0],
  [0, 0, 2, 0],
  [0, 0, 0, 0]
] as const

function initials(wheel: string): string {
  return wheel
    .split('_')
    .map((word) => word[0])
    .join('')
}

export const AID_ITEMS: readonly StripItem[] = [
  stripItem(
    'abs',
    'aids',
    ({ hot }, lamps) =>
      layers(motion('ABS', 'theater', hot, 160, FLICKER, COVER, wholeRow(lamps), whenOn(ABS))),
    pulsed(ABS, 2.2, 0.6)
  ),
  stripItem(
    'tc',
    'aids',
    ({ grip }, lamps) =>
      layers(
        motion(
          'Traction',
          'wipe',
          grip,
          260,
          { mirrored: true, hold_ms: 260 },
          COVER,
          wholeRow(lamps),
          whenOn(TRACTION)
        )
      ),
    pulsed(TRACTION, 2.4, 0.6)
  ),
  stripItem(
    'absAndTc',
    'aids',
    ({ hot, grip }, lamps) => {
      const size = share(lamps, 0.3)
      const right = line(run(lamps - size, size))
      return layers(
        motion('ABS', 'theater', hot, 160, FLICKER, line(run(0, size)), whenOn(ABS)),
        motion('Traction', 'theater', grip, 160, FLICKER, right, whenOn(TRACTION))
      )
    },
    aidsAt
  ),
  stripItem(
    'slip',
    'aids',
    ({ hot, grip }, lamps) =>
      layers(
        ...eachWheelZone(lamps, (wheel, zone) => {
          const binding = `tyre.${wheel}.slip_state`
          return solid(
            `Slip ${initials(wheel)}`,
            hot,
            { blink_ms: 160, hold_ms: 160 },
            zone,
            when(binding, 'at_or_above', 1),
            repaints(binding, ['equal', 2, grip])
          )
        })
      ),
    (seconds) => {
      const slips = turned(SLIPS, 0.9, seconds)
      return Object.fromEntries(
        WHEEL_ORDER.map((wheel, at) => [`tyre.${wheel}.slip_state`, slips[at] ?? 0])
      )
    }
  ),
  stripItem(
    'drs',
    'aids',
    ({ go }, lamps) =>
      layers(
        motion(
          'DRS available',
          'pulse',
          go,
          1000,
          rowEnds(lamps, share(lamps, 0.25)),
          whenOn('vehicle.drs.available')
        ),
        solid('DRS open', go, wholeRow(lamps), whenOn('vehicle.drs.active'))
      ),
    (seconds) => drsAt(seconds, 0.5, 0.85)
  ),
  stripItem(
    'boost',
    'aids',
    ({ near }, lamps) =>
      layers(
        motion(
          'Push to pass',
          'comet',
          near,
          420,
          { span: 4, mirrored: true },
          COVER,
          wholeRow(lamps),
          whenOn('vehicle.push_to_pass.active')
        )
      ),
    held({ 'vehicle.push_to_pass.active': 1 })
  ),
  stripItem(
    'launch',
    'aids',
    ({ ink }, lamps) =>
      layers(
        motion(
          'Launch',
          'comet',
          ink,
          1100,
          { span: 3, mirrored: true, inverted: true },
          COVER,
          wholeRow(lamps),
          whenOn('vehicle.launch_state')
        )
      ),
    held({ 'vehicle.launch_state': 1 })
  )
]
