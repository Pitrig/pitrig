import type { LedSpriteConfiguration } from '@shared/configuration-schema'
import { pixelsOf, spriteGeometry } from '@shared/led-sprite'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

const CLEAR_DIGIT = 'f'
const NAME_LENGTH = 13
const PIECE = /^(.+?) [1-4]( \d+)?$/

export function areCutFromOne(one = '', two = ''): boolean {
  const name = PIECE.exec(one)?.[1]
  return name !== undefined && PIECE.exec(two)?.[1] === name
}

export function doubledPicture(
  sprite: LedSpriteConfiguration,
  area: Box,
  shown: Box,
  piece: number
): LedSpriteConfiguration {
  const { width, height, frames } = spriteGeometry(sprite)
  const drawn = pixelsOf(sprite)
  const left = area.x + Math.trunc((area.width - width) / 2)
  const top = area.y + Math.trunc((area.height - height) / 2)
  const digitAt = (frame: number, x: number, y: number): string =>
    x < 0 || y < 0 || x >= width || y >= height
      ? CLEAR_DIGIT
      : (drawn[(frame * height + y) * width + x] ?? CLEAR_DIGIT)
  let pixels = ''
  for (let frame = 0; frame < frames; ++frame) {
    for (let y = 0; y < shown.height * 2; ++y) {
      for (let x = 0; x < shown.width * 2; ++x) {
        pixels += digitAt(
          frame,
          shown.x + Math.floor(x / 2) - left,
          shown.y + Math.floor(y / 2) - top
        )
      }
    }
  }
  const name = (sprite.id ?? 'picture').slice(0, NAME_LENGTH)
  return {
    ...sprite,
    id: piece > 0 ? `${name} ${piece}` : name,
    width: shown.width * 2,
    height: shown.height * 2,
    frame_count: frames,
    pixels
  }
}
