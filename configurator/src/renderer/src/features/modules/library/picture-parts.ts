import {
  LED_PALETTE_SIZE,
  type LedEffect,
  type LedSpriteConfiguration,
  type RgbColor
} from '@shared/configuration-schema'
import { writeMask } from '@shared/led-render'
import { BLACK, mix } from './layer-parts'

export type Rows = readonly string[]
export type Inks = Readonly<Record<string, RgbColor>>

export const TURN = Math.PI * 2
const CLEAR = '.'
const CLEAR_DIGIT = 'f'
const SHADES = LED_PALETTE_SIZE - 2

export function wave(turn: number): number {
  return 0.5 + 0.5 * Math.cos(TURN * turn)
}

export function noise(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return value - Math.floor(value)
}

export function drawnRows(
  width: number,
  height: number,
  letter: (x: number, y: number) => string
): string[] {
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_column, x) => letter(x, y)).join('')
  )
}

export function maskOf(
  width: number,
  height: number,
  holds: (x: number, y: number) => boolean
): LedEffect {
  const chosen = Array.from({ length: width * height }, (_, pixel) =>
    holds(pixel % width, Math.floor(pixel / width))
  )
  return { panel_mask: writeMask(chosen) }
}

export function picture(
  id: string,
  frames: readonly Rows[],
  inks: Inks
): LedSpriteConfiguration {
  const letters: string[] = []
  const digitOf = (letter: string): string => {
    if (letter === CLEAR) return CLEAR_DIGIT
    if (!letters.includes(letter)) letters.push(letter)
    return letters.indexOf(letter).toString(16)
  }
  const pixels = frames.map((rows) => rows.map((row) => [...row].map(digitOf).join('')).join(''))
  return {
    id,
    width: frames[0]?.[0]?.length ?? 0,
    height: frames[0]?.length ?? 0,
    frame_count: frames.length,
    palette: letters.map((letter) => ({ color: inks[letter] ?? BLACK })),
    pixels: pixels.join('')
  }
}

interface Shading {
  id: string
  width: number
  height: number
  frames: number
  colors: RgbColor | readonly RgbColor[]
}

export function shaded(
  { id, width, height, frames, colors }: Shading,
  level: (x: number, y: number, phase: number, frame: number) => number
): LedSpriteConfiguration {
  const ramp = typeof colors === 'string' ? [BLACK, colors] : colors
  const stops = ramp.length - 1
  const palette = Array.from({ length: SHADES }, (_, shade) => {
    const place = (shade / (SHADES - 1)) * stops
    const nearest = Math.round((Math.round(place) / stops) * (SHADES - 1))
    const at = nearest === shade ? Math.round(place) : place
    const low = Math.min(Math.floor(at), ramp.length - 2)
    return { color: mix(ramp[low] ?? BLACK, ramp[low + 1] ?? BLACK, at - low) }
  })
  let pixels = ''
  for (let frame = 0; frame < frames; ++frame) {
    for (let y = 0; y < height; ++y) {
      for (let x = 0; x < width; ++x) {
        const shown = Math.min(Math.max(level(x, y, frame / frames, frame), 0), 1)
        pixels += Math.round(shown * (SHADES - 1)).toString(16)
      }
    }
  }
  return { id, width, height, frame_count: frames, palette, pixels }
}

const CLOTH_FRAMES = 8

export function cloth(id: string, color: RgbColor, low = 0.16): LedSpriteConfiguration {
  return shaded({ id, width: 8, height: 8, frames: CLOTH_FRAMES, colors: color }, (x, y, phase) =>
    low + (1 - low) * wave((x + y * 0.5) / 8 - phase) ** 1.4
  )
}
