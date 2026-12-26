import type { LedEffect } from '@shared/configuration-schema'
import { COVER, layers, when, whenOn } from './layer-parts'
import type { LayerParts } from './library-types'
import { iconLayer, type SetIcon } from './set-icons'

export type SetSign = 'lowfuel' | 'pitnow' | 'heat' | 'penalty' | 'limiter' | 'pitbox'

interface SignLayer {
  id: string
  icon: SetIcon
  watch: LedEffect
  blinkMs: number
}

export const HOT_WATER = 110
export const LOW_FUEL_LAPS = 2
const QUICKEST_SHARED_BLINK = 1000

const SIGN_LAYERS: Readonly<Record<SetSign, SignLayer>> = {
  lowfuel: {
    id: 'Low fuel',
    icon: 'fuel',
    watch: when('vehicle.fuel.laps_remaining', 'below', LOW_FUEL_LAPS),
    blinkMs: 4000
  },
  pitnow: { id: 'Pit now', icon: 'box', watch: whenOn('vehicle.fuel.pit_now'), blinkMs: 1000 },
  heat: {
    id: 'Overheat',
    icon: 'heat',
    watch: when('engine.water_temperature', 'at_or_above', HOT_WATER),
    blinkMs: 1000
  },
  penalty: {
    id: 'Penalty',
    icon: 'penalty',
    watch: whenOn('session.penalty.active'),
    blinkMs: 2000
  },
  limiter: { id: 'Limiter sign', icon: 'pit', watch: whenOn('vehicle.pit_limiter'), blinkMs: 2000 },
  pitbox: { id: 'Pit box', icon: 'wrench', watch: whenOn('vehicle.in_pit_box'), blinkMs: 0 }
}

export function signLayer(sign: SetSign, shared: boolean): LayerParts {
  const { id, icon, watch, blinkMs } = SIGN_LAYERS[sign]
  const blinks = blinkMs > 0 && (shared || blinkMs <= QUICKEST_SHARED_BLINK)
  return layers(iconLayer(id, icon, watch, blinks ? { blink_ms: blinkMs } : {}))
}

export function boostSign(): LayerParts {
  const watch = whenOn('vehicle.push_to_pass.active')
  return layers(
    iconLayer('Push to pass', 'boltDim', watch, COVER),
    iconLayer('Boost flash', 'bolt', watch, { blink_ms: 320 })
  )
}
