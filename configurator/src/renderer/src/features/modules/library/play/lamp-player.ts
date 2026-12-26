import type { HardwareDeviceConfiguration, RgbColor } from '@shared/configuration-schema'
import { composeOutput, newComposerState, type ShownValue } from '@shared/led-compose'
import type { Reading } from '@shared/led-gates'
import { LED_EFFECT_READS_VALUE } from '@shared/led-render'
import { GAME_RUNNING } from '../../no-game'
import { GEAR } from '../demo-values'
import type { DemoValues, LayerParts } from '../library-types'

export interface LampSize {
  width: number
  height: number
  strip: boolean
}

export interface LampPlayer {
  size: LampSize
  frame: (nowMs: number, values: DemoValues) => RgbColor[]
}

const FULL_BRIGHTNESS = 255
const IN_GAME: DemoValues = { [GAME_RUNNING]: 1 }

function deviceOf(
  { effects, sprites = [] }: LayerParts,
  { width, height, strip }: LampSize
): HardwareDeviceConfiguration {
  const shown = { brightness: FULL_BRIGHTNESS, effects, sprites }
  return strip
    ? { type: 'rgb_strip', count: width, ...shown }
    : {
        type: 'rgb_matrix',
        width,
        height,
        order: 'progressive',
        origin: 'top_left',
        ...shown
      }
}

function gearLetter(gear: number): string {
  if (gear === 0) return 'N'
  return gear < 0 ? 'R' : String(gear)
}

export function lampPlayer(parts: LayerParts, size: LampSize): LampPlayer {
  const device = deviceOf(parts, size)
  const state = newComposerState()
  return {
    size,
    frame: (nowMs, values) => {
      const known: DemoValues = { ...IN_GAME, ...values }
      const read = (binding = ''): Reading => {
        const value = known[binding]
        return value === undefined ? { present: false } : { present: true, value }
      }
      const shown = parts.effects.map((effect): ShownValue => {
        const binding = effect.source?.binding ?? ''
        if (!LED_EFFECT_READS_VALUE.has(effect.type ?? 'solid')) return {}
        const { value } = read(binding)
        if (value === undefined) return {}
        return binding === GEAR ? { value, valueText: gearLetter(value) } : { value }
      })
      const input = { nowMs: Math.round(nowMs), idle: false, read, shown }
      return composeOutput(device, input, state).frame
    }
  }
}
