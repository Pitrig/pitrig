import {
  MAXIMUM_LED_SPRITE_FRAMES,
  type LedEffect,
  type LedSpriteConfiguration,
  type RgbColor
} from '@shared/configuration-schema'
import { SPRITE_DIGIT_BUDGET, USABLE_PALETTE } from '@shared/led-sprite'
import type { PanelSize } from '../library-types'
import { maskOf, picture } from '../picture-parts'
import { hasOnePlace } from '../place/panel-place'
import { boxOf, type LampBox } from './bar-runs'

export type BarShade = (step: number, now: number) => RgbColor | undefined

const CLEAR = '.'
const LETTERS = 'abcdefghijklmno'
const BASIC_LAMPS = 64

export interface BarPicture {
  sprite: LedSpriteConfiguration
  from: number
  frames: number
  box: LedEffect
}

interface Piece {
  from: number
  to: number
  box: LampBox
  frames: string[][][]
  inks: string[]
}

export function tailLevels({ width, height }: PanelSize): readonly number[] {
  return width * height > BASIC_LAMPS ? [1, 0.3] : [1, 0.42, 0.16, 0.06]
}

function inBox(box: LampBox, panel: PanelSize): LedEffect {
  const { width, height } = panel
  const isInMiddle = box.left * 2 + box.width === width && box.top * 2 + box.height === height
  const isWhole = box.width === width && box.height === height
  if (isWhole || (isInMiddle && hasOnePlace(panel))) return {}
  return maskOf(
    width,
    height,
    (x, y) =>
      x >= box.left && x < box.left + box.width && y >= box.top && y < box.top + box.height
  )
}

function fits({ frames, box, inks }: Piece): boolean {
  return (
    frames.length <= MAXIMUM_LED_SPRITE_FRAMES &&
    frames.length * box.width * box.height <= SPRITE_DIGIT_BUDGET &&
    inks.length <= USABLE_PALETTE
  )
}

export function barPictures(
  steps: readonly (readonly number[])[],
  panel: PanelSize,
  shade: BarShade,
  after: number
): BarPicture[] {
  const count = steps.length
  const drawn = (from: number, to: number): Piece => {
    const last = Math.min(to + after, count)
    const box = boxOf(steps.slice(from - 1, to).flat(), panel.width)
    const frames = Array.from({ length: last - from + 2 }, (_, frame) => {
      const grid = Array.from({ length: box.height }, () => Array<string>(box.width).fill(CLEAR))
      for (let step = from; step <= to; ++step) {
        const color = shade(step, from - 1 + frame)
        if (!color) continue
        for (const lamp of steps[step - 1] ?? []) {
          const row = grid[Math.floor(lamp / panel.width) - box.top]
          if (row) row[(lamp % panel.width) - box.left] = color
        }
      }
      return grid
    })
    const inks = [...new Set(frames.flat(2).filter((ink) => ink !== CLEAR))]
    return { from, to, box, frames, inks }
  }

  const pieces: Piece[] = []
  for (let from = 1; from <= count; ) {
    let piece = drawn(from, from)
    while (piece.to < count) {
      const longer = drawn(from, piece.to + 1)
      if (!fits(longer)) break
      piece = longer
    }
    pieces.push(piece)
    from = piece.to + 1
  }

  return pieces.map(({ from, box, frames, inks }, index) => {
    const letterOf = (ink: string): string =>
      ink === CLEAR ? CLEAR : (LETTERS[inks.indexOf(ink)] ?? CLEAR)
    const colors = Object.fromEntries(
      inks.map((ink, at) => [LETTERS[at] ?? '', ink as RgbColor])
    )
    const sprite = picture(
      pieces.length > 1 ? `revs-${index + 1}` : 'revs',
      frames.map((grid) => grid.map((row) => row.map(letterOf).join(''))),
      colors
    )
    return { sprite, from, frames: frames.length, box: inBox(box, panel) }
  })
}
