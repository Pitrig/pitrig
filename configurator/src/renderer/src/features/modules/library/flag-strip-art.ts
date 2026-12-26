import type { LedEffect, LedSpriteConfiguration, RgbColor } from '@shared/configuration-schema'
import { ANY_SECTOR_YELLOW, SECTOR_YELLOWS } from '../combined-fields'
import { FLAG_COLORS } from './color-schemes'
import { FLAG_LAYER_IDS, whileFlag, type DrawnFlag, type PlainFlag } from './flag-signs'
import {
  BLACK,
  COVER,
  each,
  fade,
  layers,
  line,
  looped,
  motion,
  run,
  solid,
  whenOn
} from './layer-parts'
import type { LayerParts } from './library-types'
import { drawnRows, picture, shaded, wave } from './picture-parts'
import { marked, pictureWidth, rowEnds, share, spread, wholeRow } from './strip-moves'

const { white, red, orange, yellow, amber } = FLAG_COLORS
const FAINT_YELLOW = '#403A00'

const WAVE_MS: Readonly<Record<PlainFlag, number>> = {
  green: 70,
  yellow: 60,
  blue: 70,
  white: 110,
  red: 62
}

export function blocksSwapped(
  id: string,
  lamps: number,
  size: number,
  one: RgbColor,
  two: RgbColor
): LedSpriteConfiguration {
  const frames = [0, 1].map((turn) =>
    drawnRows(pictureWidth(lamps), 1, (x) => ((Math.floor(x / size) + turn) % 2 ? 'a' : 'b'))
  )
  return picture(id, frames, { a: one, b: two })
}

function flagLayer(
  flag: DrawnFlag,
  sprite: LedSpriteConfiguration,
  speedMs: number,
  lamps: number
): LayerParts {
  const id = FLAG_LAYER_IDS[flag]
  const where = spread(lamps)
  return {
    effects: [looped(sprite.id, speedMs, { id, ...COVER, ...where, ...whileFlag(flag) })],
    sprites: [sprite]
  }
}

export function wavingRow(flag: PlainFlag, lamps: number): LayerParts {
  const width = pictureWidth(lamps)
  const size = { id: flag, width, height: 1, frames: 8, colors: FLAG_COLORS[flag] }
  const sprite = shaded(
    size,
    (x, _y, phase) => 0.1 + 0.9 * wave(x / Math.min(width, 12) - phase) ** 1.6
  )
  return flagLayer(flag, sprite, WAVE_MS[flag], lamps)
}

export function runningChequer(lamps: number): LayerParts {
  const frames = [0, 1, 2, 3].map((shift) =>
    drawnRows(pictureWidth(lamps), 1, (x) => ((x + 4 - shift) % 4 < 2 ? 'w' : 'k'))
  )
  const sprite = picture('chequer', frames, { w: white, k: BLACK })
  return flagLayer('chequer', sprite, 170, lamps)
}

export function doubleYellowRow(lamps: number): LayerParts {
  const size = Math.ceil(pictureWidth(lamps) / 4)
  const sprite = blocksSwapped('dyellow', lamps, size, yellow, fade(yellow, 0.07))
  return flagLayer('dyellow', sprite, 230, lamps)
}

export function debrisRow(lamps: number): LayerParts {
  return flagLayer('debris', blocksSwapped('debris', lamps, 2, yellow, red), 500, lamps)
}

export function safetyCarRoof(lamps: number): LayerParts {
  const size = Math.ceil(pictureWidth(lamps) / 4)
  const sprite = blocksSwapped('sc', lamps, size, amber, fade(amber, 0.08))
  return flagLayer('safetycar', sprite, 260, lamps)
}

export function meatballRow(lamps: number): LayerParts {
  const watch = whileFlag('meatball')
  const dark = rowEnds(lamps, share(lamps, 0.3))
  return marked(
    lamps,
    motion(FLAG_LAYER_IDS.meatball, 'pulse', orange, 800, COVER, wholeRow(lamps), watch),
    solid('Meatball cut', BLACK, dark, watch)
  )
}

export function lastLapComet(lamps: number): LayerParts {
  const where = wholeRow(lamps)
  return layers(
    motion(
      FLAG_LAYER_IDS.lastlap,
      'comet',
      white,
      1300,
      { span: 6 },
      COVER,
      where,
      whileFlag('lastlap')
    )
  )
}

export function rowThirds(lamps: number): LedEffect[] {
  const size = Math.max(1, Math.floor((lamps - 2) / 3))
  const gap = (lamps - size * 3) / 2
  return [0, 1, 2].map((third) => line(run(Math.round(third * (size + gap)), size)))
}

export function sectorRow(lamps: number): LayerParts {
  const zones = rowThirds(lamps)
  const map = each(...zones.flatMap(({ parts = [] }) => parts))
  return layers(
    solid('Sector map', FAINT_YELLOW, map, whenOn(ANY_SECTOR_YELLOW)),
    ...zones.map((zone, sector) =>
      solid(`Sector ${sector + 1}`, yellow, zone, whenOn(SECTOR_YELLOWS[sector] ?? ''))
    )
  )
}
