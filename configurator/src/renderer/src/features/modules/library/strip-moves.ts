import type { LedAnimationKind, LedEffect, RgbColor } from '@shared/configuration-schema'
import { BLACK, COVER, each, layers, line, run } from './layer-parts'
import type { LayerParts } from './library-types'
import {
  DOUBLE_FLASH,
  DOUBLE_FLASH_MS,
  inkedSprite,
  movingSprite,
  tinted,
  wrapped,
  type MovingLayer
} from './look-moves'
import { drawnRows, type Rows } from './picture-parts'

export type StripMove =
  | 'double'
  | 'pulse'
  | 'halves'
  | 'curtain'
  | 'rings'
  | 'arrows'
  | 'stripes'
  | 'frame'
  | 'beacon'

export const LONGEST_ROW = 16
export const FEWEST_FOR_A_MARK = 3

export function pictureWidth(lamps: number): number {
  return Math.min(lamps, LONGEST_ROW)
}

export function spread(lamps: number, first = 0): LedEffect {
  return each(
    ...Array.from({ length: Math.ceil(lamps / LONGEST_ROW) }, (_, index) => {
      const from = index * LONGEST_ROW
      return run(first + from, Math.min(LONGEST_ROW, lamps - from))
    })
  )
}

export function wholeRow(lamps: number): LedEffect {
  return line(run(0, lamps))
}

export function rowEnds(lamps: number, size: number): LedEffect {
  return each(run(0, size), run(lamps - size, size, true))
}

export function share(lamps: number, part: number): number {
  return Math.max(1, Math.round(lamps * part))
}

export function marked(lamps: number, field: LedEffect, mark: LedEffect): LayerParts {
  return lamps < FEWEST_FOR_A_MARK ? layers(field) : layers(field, mark)
}

function doubleFlash(lit: string, dark: string, width: number): Rows[] {
  return DOUBLE_FLASH.map((on) => [(on ? lit : dark).repeat(width)])
}

export function stripVeil(lamps: number): MovingLayer {
  const id = 'veil-double'
  return {
    layer: { ...movingSprite(id, DOUBLE_FLASH_MS, true), ...spread(lamps) },
    sprite: inkedSprite(id, doubleFlash('.', 'K', pictureWidth(lamps)))
  }
}

function animated(
  animation: LedAnimationKind,
  color: RgbColor,
  speedMs: number,
  ...more: LedEffect[]
): MovingLayer {
  const layer: LedEffect = { type: 'animation', animation, color, speed_ms: speedMs, ...COVER }
  return { layer: Object.assign(layer, ...more) }
}

function halvesInTurn(color: RgbColor, lamps: number, side: number): MovingLayer[] {
  const half = side || Math.max(1, Math.floor(lamps / 2))
  const rest = side || lamps - half
  const blink = { blink_ms: 500 }
  const left: LedEffect = { type: 'solid', color, ...COVER, ...blink, ...line(run(0, half)) }
  if (rest === 0) return [{ layer: left }]
  const right: LedEffect = {
    type: 'solid',
    color: BLACK,
    background_color: color,
    ...blink,
    ...line(run(lamps - rest, rest))
  }
  return [{ layer: left }, { layer: right }]
}

function runningStripes(color: RgbColor, width: number, where: LedEffect): MovingLayer {
  const frames = Array.from({ length: 4 }, (_, frame) =>
    drawnRows(width, 1, (x) => (wrapped(x - frame, 4) < 2 ? 'X' : 'K'))
  )
  return {
    layer: { ...movingSprite('stripes', 130, false, tinted(color)), ...where },
    sprite: inkedSprite('stripes', frames)
  }
}

export function stripMove(
  move: StripMove,
  color: RgbColor,
  lamps: number,
  side = 0
): MovingLayer[] {
  const size = side || lamps
  const where = side ? rowEnds(lamps, side) : wholeRow(lamps)
  const pictures = side ? where : spread(lamps)
  const inward = side ? {} : { mirrored: true, inverted: true }
  const outward = side ? { inverted: true } : { mirrored: true }
  switch (move) {
    case 'double':
      return [
        {
          layer: { ...movingSprite('double', DOUBLE_FLASH_MS, true, tinted(color)), ...pictures },
          sprite: inkedSprite('double', doubleFlash('X', '.', pictureWidth(size)))
        }
      ]
    case 'pulse':
      return [animated('pulse', color, 1000, where)]
    case 'curtain':
      return [animated('wipe', color, 700, inward, where)]
    case 'rings':
      return [animated('wipe', color, 700, outward, where)]
    case 'arrows': {
      const span = Math.min(5, Math.max(1, Math.ceil(size / 4)))
      return [animated('comet', color, 650, { span }, inward, where)]
    }
    case 'beacon': {
      const span = Math.max(1, Math.min(12, Math.round(size / 4)))
      return [animated('bounce', color, 1100, { span }, where)]
    }
    case 'frame': {
      const edge = side || share(lamps, 0.25)
      return [animated('wipe', color, 420, { inverted: true }, rowEnds(lamps, edge))]
    }
    case 'stripes':
      return [runningStripes(color, pictureWidth(size), pictures)]
    case 'halves':
      return halvesInTurn(color, lamps, side)
  }
}
