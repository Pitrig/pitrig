import type { LedEffect, RgbColor } from './configuration-schema'
import { deviceFloat } from './contract-number'
import { dim } from './led-blend'
import { place, surfaceSize, type Surface } from './led-surface'
import { wheel } from './led-rainbow'

const STROBE_DUTY = 0.125
const SPARKLE_STRIDE = 131

function scatter(value: number): number {
  let x = value >>> 0
  x ^= x >>> 16
  x = Math.imul(x, 0x7feb352d) >>> 0
  x ^= x >>> 15
  x = Math.imul(x, 0x846ca68b) >>> 0
  x ^= x >>> 16
  return x >>> 0
}

function sweepOf(phase: number): number {
  return deviceFloat(1 - Math.abs(deviceFloat(2 * phase - 1)))
}

function paintClassic(surface: Surface, effect: LedEffect, color: RgbColor, phase: number): void {
  const lamps = surfaceSize(surface)
  const head = deviceFloat(phase * lamps)
  const sweep = sweepOf(phase)
  const breath = 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI)
  for (let index = 0; index < lamps; ++index) {
    switch (effect.animation ?? 'rainbow') {
      case 'rainbow':
        place(surface, index, wheel(phase + index / lamps))
        break
      case 'pulse':
        place(surface, index, dim(color, breath))
        break
      case 'wipe':
        if (index < head) place(surface, index, color)
        break
      case 'chase':
        if (Math.floor(head) % lamps === index) place(surface, index, color)
        break
      case 'scan':
        place(surface, index, dim(color, 1 - Math.abs(index - sweep * (lamps - 1))))
        break
      default:
        break
    }
  }
}

export function paintAnimation(
  surface: Surface,
  effect: LedEffect,
  color: RgbColor,
  phase: number,
  pass: number
): void {
  const lamps = surfaceSize(surface)
  if (lamps === 0) return
  const span = Math.max(effect.span ?? 3, 1)
  switch (effect.animation ?? 'rainbow') {
    case 'comet': {
      const head = Math.floor(deviceFloat(phase * lamps)) % lamps
      for (let back = 0; back <= span && back < lamps; ++back) {
        place(surface, (head + lamps - back) % lamps, dim(color, 1 - back / (span + 1)))
      }
      break
    }
    case 'theater':
      for (let index = Math.floor(deviceFloat(phase * span)) % span; index < lamps; index += span) {
        place(surface, index, color)
      }
      break
    case 'sparkle':
      for (let spark = 0; spark < span; ++spark) {
        const seed = (Math.imul(pass >>> 0, SPARKLE_STRIDE) + spark) >>> 0
        place(surface, scatter(seed) % lamps, dim(color, 1 - phase))
      }
      break
    case 'strobe':
      if (phase < STROBE_DUTY) {
        for (let index = 0; index < lamps; ++index) place(surface, index, color)
      }
      break
    case 'bounce': {
      const block = Math.min(span, lamps)
      const start = Math.round(deviceFloat(sweepOf(phase) * (lamps - block)))
      for (let index = start; index < start + block; ++index) place(surface, index, color)
      break
    }
    default:
      paintClassic(surface, effect, color, phase)
  }
}
