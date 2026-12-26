import type { LedSpriteConfiguration } from '@shared/configuration-schema'
import {
  frameTimeOf,
  freeSpriteId,
  paletteOf,
  pixelsOf,
  spriteGeometry
} from '@shared/led-sprite'
import type { LayerParts } from './library-types'

function drawingOf(sprite: LedSpriteConfiguration): string {
  const { width, height, frames } = spriteGeometry(sprite)
  const colors = paletteOf(sprite).map(({ color = '' }) => color.toLowerCase())
  const times = Array.from({ length: frames }, (_, frame) => frameTimeOf(sprite, frame))
  return [width, height, frames, ...times, ...colors, pixelsOf(sprite)].join(' ')
}

export function samePicture(one: LedSpriteConfiguration, two: LedSpriteConfiguration): boolean {
  return drawingOf(one) === drawingOf(two)
}

export function mergedPictures(
  held: readonly LedSpriteConfiguration[],
  { effects, sprites = [] }: LayerParts
): Required<LayerParts> {
  const all = [...held]
  const names = new Map<string, string>()
  for (const sprite of sprites) {
    const known = all.find((entry) => samePicture(entry, sprite))
    const wanted = sprite.id ?? ''
    if (known) {
      names.set(wanted, known.id ?? '')
      continue
    }
    const id = freeSpriteId(all.map((entry) => entry.id ?? ''), wanted)
    names.set(wanted, id)
    all.push({ ...sprite, id })
  }
  return {
    effects: effects.map((effect) => {
      const id = effect.sprite === undefined ? undefined : names.get(effect.sprite)
      return id === undefined || id === effect.sprite ? effect : { ...effect, sprite: id }
    }),
    sprites: all.slice(held.length)
  }
}

export function joinedApart(...list: readonly LayerParts[]): Required<LayerParts> {
  const whole: Required<LayerParts> = { effects: [], sprites: [] }
  for (const parts of list) {
    const { effects, sprites } = mergedPictures(whole.sprites, parts)
    whole.effects.push(...effects)
    whole.sprites.push(...sprites)
  }
  return whole
}
