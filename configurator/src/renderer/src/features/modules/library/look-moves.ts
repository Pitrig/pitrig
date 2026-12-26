import type { LedEffect, LedSpriteConfiguration, RgbColor } from '@shared/configuration-schema'
import { BLACK, looped } from './layer-parts'
import { drawnRows, TURN, type Rows } from './picture-parts'

export type PanelMove =
  | 'pole'
  | 'double'
  | 'halves'
  | 'curtain'
  | 'rings'
  | 'arrows'
  | 'stripes'
  | 'beacon'

export type FrameMiddle = 'open' | 'dark' | 'lit'

export interface MovingLayer {
  layer: LedEffect
  sprite?: LedSpriteConfiguration
}

interface Pattern {
  frames: number
  speed: number
  sharp?: boolean
  lit: (x: number, y: number, frame: number, width: number, height: number) => boolean
}

const LIT = 'X'
const DARK = 'K'
const CLEAR = '.'
const DIGITS: Readonly<Record<string, string>> = { [LIT]: '0', [DARK]: '1', [CLEAR]: 'f' }
export const DOUBLE_FLASH: readonly boolean[] = [true, false, true, false, false, false, false]
export const DOUBLE_FLASH_MS = 140

export function wrapped(value: number, size: number): number {
  return ((value % size) + size) % size
}

function toEdge(at: number, size: number): number {
  return Math.min(at, size - 1 - at)
}

export function toMiddle(at: number, size: number): number {
  return Math.floor(Math.abs(at - (size - 1) / 2))
}

function depthAt(x: number, y: number, width: number, height: number): number {
  return Math.min(toEdge(x, width), toEdge(y, height))
}

function onPole(x: number, y: number, frame: number): boolean {
  if (x === 0) return true
  const top = 1 + Math.round(Math.min(1, x / 3) * Math.sin(TURN * ((x - frame) / 8)))
  return y >= top && y < top + 5
}

function inBeam(x: number, y: number, frame: number, width: number, height: number): boolean {
  const across = x - (width - 1) / 2
  const down = y - (height - 1) / 2
  if (Math.hypot(across, down) < 1) return true
  const angle = Math.atan2(down, across) - (frame / 8) * Math.PI + Math.PI / 2
  return Math.abs(wrapped(angle, Math.PI) - Math.PI / 2) < 0.62
}

const PATTERNS: Readonly<Record<PanelMove, Pattern>> = {
  pole: { frames: 8, speed: 95, lit: onPole },
  double: {
    frames: DOUBLE_FLASH.length,
    speed: DOUBLE_FLASH_MS,
    sharp: true,
    lit: (_x, _y, frame) => DOUBLE_FLASH[frame] === true
  },
  halves: {
    frames: 2,
    speed: 250,
    sharp: true,
    lit: (x, _y, frame, width) => x < width / 2 === (frame === 0)
  },
  curtain: {
    frames: 10,
    speed: 80,
    lit: (x, _y, frame) => (frame < 5 ? toEdge(x, 8) <= frame : toEdge(x, 8) > frame - 5)
  },
  rings: {
    frames: 4,
    speed: 130,
    lit: (x, y, frame, width, height) => {
      const deepest = Math.floor((Math.min(width, height) - 1) / 2)
      return wrapped(deepest - depthAt(x, y, width, height) - frame, 4) < 2
    }
  },
  arrows: {
    frames: 4,
    speed: 120,
    lit: (x, y, frame, width) => wrapped(y - toMiddle(x, width) + frame, 4) < 2
  },
  stripes: { frames: 8, speed: 80, lit: (x, y, frame) => wrapped(x + y - frame, 8) < 4 },
  beacon: { frames: 8, speed: 80, lit: inBeam }
}

function drawnFrames(
  frames: number,
  width: number,
  height: number,
  letter: (x: number, y: number, frame: number) => string
): Rows[] {
  return Array.from({ length: frames }, (_, frame) =>
    drawnRows(width, height, (x, y) => letter(x, y, frame))
  )
}

export function inkedSprite(id: string, frames: readonly Rows[]): LedSpriteConfiguration {
  const digits = (rows: Rows): string =>
    rows.map((row) => [...row].map((letter) => DIGITS[letter] ?? '').join('')).join('')
  return {
    id,
    width: frames[0]?.[0]?.length ?? 0,
    height: frames[0]?.length ?? 0,
    frame_count: frames.length,
    palette: [{ color: '#FFFFFF' }, { color: BLACK }],
    pixels: frames.map(digits).join('')
  }
}

export function tinted(color: RgbColor): LedEffect {
  return { color_rules: [{ op: 'at_or_above', value: 0, color }] }
}

export function movingSprite(
  sprite: string,
  speedMs: number,
  sharp: boolean,
  more: LedEffect = {}
): LedEffect {
  return looped(sprite, speedMs, { ...(sharp ? { sprite_blend: false } : {}), ...more })
}

function alongFrame(x: number, y: number, width: number, height: number): number {
  const top = toMiddle(0, width) + height - 1
  if (y === height - 1) return toMiddle(x, width)
  return y === 0 ? top + toEdge(x, width) : top - y
}

export function frameMove(color: RgbColor, middle: FrameMiddle): MovingLayer {
  const id = middle === 'lit' ? 'frame' : `frame-${middle}`
  const inside = { open: CLEAR, dark: DARK, lit: LIT }[middle]
  const frames = drawnFrames(4, 8, 8, (x, y, frame) => {
    const depth = depthAt(x, y, 8, 8)
    if (depth === 0) return wrapped(alongFrame(x, y, 8, 8) - frame, 4) < 2 ? LIT : DARK
    return middle === 'lit' && depth === 1 ? DARK : inside
  })
  return {
    layer: movingSprite(id, 100, false, tinted(color)),
    sprite: inkedSprite(id, frames)
  }
}

export function panelMove(move: PanelMove, color: RgbColor): MovingLayer {
  const { frames, speed, sharp = false, lit } = PATTERNS[move]
  const unlit = sharp ? CLEAR : DARK
  return {
    layer: movingSprite(move, speed, sharp, tinted(color)),
    sprite: inkedSprite(
      move,
      drawnFrames(frames, 8, 8, (x, y, frame) => (lit(x, y, frame, 8, 8) ? LIT : unlit))
    )
  }
}

export function panelVeil(move: PanelMove): MovingLayer {
  const { frames, speed, lit } = PATTERNS[move]
  const id = `veil-${move}`
  return {
    layer: movingSprite(id, speed, true),
    sprite: inkedSprite(
      id,
      drawnFrames(frames, 8, 8, (x, y, frame) => (lit(x, y, frame, 8, 8) ? CLEAR : DARK))
    )
  }
}
