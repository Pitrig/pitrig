import { FIXED_COLORS } from '../color-schemes'
import { aidsAt, drsAt, GEAR, held, pulsed, turned } from '../demo-values'
import {
  COVER,
  layers,
  looped,
  repaints,
  solid,
  whenOn
} from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import { shaded } from '../picture-parts'
import {
  area,
  breathingIcon,
  carBody,
  eachWheel,
  shades,
  smallGear,
  wheelBox,
  WHEELS
} from './panel-parts'
import { wrapped } from '../look-moves'

const ABS = 'vehicle.aids.abs_active'
const TRACTION = 'vehicle.aids.traction_control_active'
const SLIPS = [
  [1, 0, 0, 0],
  [1, 1, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 2, 2],
  [0, 0, 0, 2],
  [0, 0, 0, 0]
] as const

function fromMiddle(x: number): number {
  return Math.abs(x - 3.5)
}

export const AID_ITEMS: readonly PanelItem[] = [
  panelItem(
    'abs',
    'aids',
    ({ hot, ink }) =>
      breathingIcon(
        { id: 'ABS', icon: 'abs', inks: { X: hot, W: ink }, speedMs: 110, low: 0.2 },
        { hold_ms: 250, ...whenOn(ABS) }
      ),
    pulsed(ABS, 2.4, 0.7)
  ),
  panelItem(
    'tc',
    'aids',
    ({ grip, ink }) =>
      breathingIcon(
        { id: 'Traction', icon: 'tc', inks: { X: grip, W: ink }, speedMs: 130, low: 0.2 },
        { hold_ms: 250, ...whenOn(TRACTION) }
      ),
    pulsed(TRACTION, 2.4, 0.7)
  ),
  panelItem(
    'corners',
    'aids',
    (scheme) => {
      const flicker = { blink_ms: 160, hold_ms: 160 }
      const left = area((x, y) => x + y < 3 || x + 7 - y < 3)
      const right = area((x, y) => 7 - x + y < 3 || 14 - x - y < 3)
      return layers(
        smallGear(scheme),
        solid('ABS', scheme.hot, flicker, left, whenOn(ABS)),
        solid('Traction', scheme.grip, flicker, right, whenOn(TRACTION))
      )
    },
    (seconds) => ({ [GEAR]: 3, ...aidsAt(seconds) })
  ),
  panelItem(
    'slip',
    'aids',
    ({ grip, hot }) =>
      layers(
        carBody(),
        ...eachWheel((wheel, x, y) =>
          solid(
            `Slip ${wheel}`,
            FIXED_COLORS.off,
            wheelBox(x, y),
            repaints(`tyre.${wheel}.slip_state`, ['equal', 2, grip, 160], ['equal', 1, hot, 160])
          )
        )
      ),
    (seconds) => {
      const slips = turned(SLIPS, 0.9, seconds)
      return Object.fromEntries(
        WHEELS.map((wheel, at) => [`tyre.${wheel}.slip_state`, slips[at] ?? 0])
      )
    }
  ),
  panelItem(
    'drs',
    'aids',
    ({ go }) => ({
      effects: [
        looped('drsready', 700, {
          id: 'DRS available',
          ...COVER,
          ...whenOn('vehicle.drs.available')
        }),
        looped('drsopen', 90, { id: 'DRS open', ...COVER, ...whenOn('vehicle.drs.active') })
      ],
      sprites: [
        shaded(
          { id: 'drsready', width: 8, height: 8, frames: 2, colors: go },
          (x, y, _phase, frame) => {
            const lit = (y - fromMiddle(x) + 8.5) % 4 < 1.5
            return lit ? (frame > 0 ? 0.18 : 0.6) : 0
          }
        ),
        shaded({ id: 'drsopen', width: 8, height: 8, frames: 8, colors: go }, (x, y, phase) =>
          wrapped(y + phase * 4 - fromMiddle(x), 4) < 1.6 ? 1 : 0.06
        )
      ]
    }),
    (seconds) => drsAt(seconds, 0.45, 0.92)
  ),
  panelItem(
    'boost',
    'aids',
    ({ near }) =>
      breathingIcon(
        { id: 'Push to pass', icon: 'bolt', inks: shades(near), speedMs: 160, low: 0.35 },
        whenOn('vehicle.push_to_pass.active')
      ),
    held({ 'vehicle.push_to_pass.active': 1 })
  ),
  panelItem(
    'launch',
    'aids',
    ({ ink }) => ({
      effects: [
        looped('launch', 120, { id: 'Launch', ...COVER, ...whenOn('vehicle.launch_state') })
      ],
      sprites: [
        shaded({ id: 'launch', width: 8, height: 8, frames: 8, colors: ink }, (x, y, phase) => {
          const behind = wrapped(y + phase * 8 - fromMiddle(x), 8)
          return behind < 4 ? 1 - behind / 4 : 0
        })
      ]
    }),
    held({ 'vehicle.launch_state': 1 })
  )
]
