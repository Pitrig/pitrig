import type { HardwareDeviceConfiguration, RgbColor } from '@shared/configuration-schema'
import { composeOutput, type LayerDrive, type LayerState } from '@shared/led-compose'
import { LED_EFFECT_READS_VALUE } from '@shared/led-render'
import { GEAR } from '../demo-values'
import type { DemoValues, LayerParts } from '../library-types'

export interface LampSize {
  width: number
  height: number
  strip: boolean
}

export interface LampPlayer {
  size: LampSize
  frame: (nowMs: number, values: DemoValues, idle: boolean) => RgbColor[]
}

const FULL_BRIGHTNESS = 255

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
  const states: LayerState[] = []
  return {
    size,
    frame: (nowMs, values, idle) => {
      const drives = parts.effects.map((effect): LayerDrive => {
        if (idle) return { present: false }
        const watched = values[effect.condition_source?.binding ?? '']
        const binding = effect.source?.binding ?? ''
        const value = LED_EFFECT_READS_VALUE.has(effect.type ?? 'solid')
          ? values[binding]
          : undefined
        return {
          present: watched !== undefined,
          ...(watched === undefined ? {} : { watched }),
          ...(value === undefined ? {} : { value }),
          ...(value === undefined || binding !== GEAR ? {} : { valueText: gearLetter(value) })
        }
      })
      return composeOutput(device, { nowMs: Math.round(nowMs), idle, drives }, states).frame
    }
  }
}
