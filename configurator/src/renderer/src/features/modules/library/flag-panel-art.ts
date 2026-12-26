import type { LedEffect } from '@shared/configuration-schema'
import { SECTOR_YELLOWS, ANY_SECTOR_YELLOW } from '../sector-yellows'
import { FLAG_COLORS } from './color-schemes'
import { BEAT_MS, FLAG_LAYER_IDS, whileFlag, type PlainFlag } from './flag-signs'
import { ICON_ART, letteredRows } from './icon-art'
import { BLACK, COVER, fade, layers, looped, solid, whenOn } from './layer-parts'
import type { LayerParts, PanelSize } from './library-types'
import { cloth, drawnRows, maskOf, picture, shaded, TURN, wave } from './picture-parts'

const { white, red, orange, yellow } = FLAG_COLORS
const FAINT_YELLOW = '#403A00'
const WIDTH_WITH_GAPS = 5

const CLOTHS: Readonly<Record<PlainFlag, { speed: number; low: number }>> = {
  green: { speed: 80, low: 0.25 },
  white: { speed: 120, low: 0.2 },
  blue: { speed: 75, low: 0.14 },
  yellow: { speed: 62, low: 0.12 },
  red: { speed: 66, low: 0.14 }
}

export function clothSpeed(flag: PlainFlag): number {
  return CLOTHS[flag].speed
}

export function wavingCloth(flag: PlainFlag): LayerParts {
  const { speed, low } = CLOTHS[flag]
  const id = FLAG_LAYER_IDS[flag]
  return {
    effects: [looped(flag, speed, { id, ...COVER, ...whileFlag(flag) })],
    sprites: [cloth(flag, FLAG_COLORS[flag], low)]
  }
}

export function wavingChequer(): LayerParts {
  const size = { id: 'chequer', width: 8, height: 8, frames: 16, colors: white }
  return {
    effects: [
      looped('chequer', 85, { id: FLAG_LAYER_IDS.chequer, ...COVER, ...whileFlag('chequer') })
    ],
    sprites: [
      shaded(size, (x, y, phase) =>
        (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? 0 : 0.42 + 0.58 * wave((x + y) / 11 - phase)
      )
    ]
  }
}

export function stopSign(): LayerParts {
  const field = Array.from({ length: 8 }, () => 'XXXXXXXX')
  return {
    effects: [looped('red', 330, { id: FLAG_LAYER_IDS.red, ...COVER, ...whileFlag('red') })],
    sprites: [picture('red', [ICON_ART.stop, field], { X: red, W: white })]
  }
}

export function blinkingBlackFrame(): LayerParts {
  const watch = whileFlag('black')
  const inside = maskOf(8, 8, (x, y) => x > 0 && x < 7 && y > 0 && y < 7)
  return layers(
    solid(FLAG_LAYER_IDS.black, white, { blink_ms: BEAT_MS }, COVER, watch),
    solid('Black field', BLACK, inside, watch)
  )
}

export function breathingWarning(): LayerParts {
  const frame = (lit: string): string[] =>
    drawnRows(8, 8, (x, y) => (x + y > 7 ? lit : x + y === 7 ? 'g' : 'K'))
  const inks = { W: white, w: fade(white, 0.45), g: fade(white, 0.3), K: BLACK }
  return {
    effects: [
      looped('bw', 900, { id: FLAG_LAYER_IDS.blackwhite, ...COVER, ...whileFlag('blackwhite') })
    ],
    sprites: [picture('bw', [frame('W'), frame('w')], inks)]
  }
}

export function breathingMeatball(): LayerParts {
  const size = { id: 'meatball', width: 8, height: 8, frames: 8, colors: orange }
  return {
    effects: [
      looped('meatball', 130, { id: FLAG_LAYER_IDS.meatball, ...COVER, ...whileFlag('meatball') })
    ],
    sprites: [
      shaded(size, (x, y, phase) =>
        3.6 + 0.55 * Math.cos(TURN * phase) - Math.hypot(x - 3.5, y - 3.5)
      )
    ]
  }
}

export function breathingDebris(): LayerParts {
  const rows = (row: string): string[] => Array.from({ length: 8 }, () => row)
  const inks = { Y: yellow, R: red, y: fade(yellow, 0.4), r: fade(red, 0.4) }
  const layer = { id: FLAG_LAYER_IDS.debris, ...COVER, ...whileFlag('debris') }
  return {
    effects: [looped('debris', 650, layer)],
    sprites: [picture('debris', [rows('YYRRYYRR'), rows('yyrryyrr')], inks)]
  }
}

export function safetyCarBanner(): LayerParts {
  const letters = letteredRows('SC', '.', 'W').slice(1, 6)
  const roof = (row: string): string[] => [...letters, '........', row, row]
  return {
    effects: [
      looped('safetycar', 280, {
        id: FLAG_LAYER_IDS.safetycar,
        ...COVER,
        ...whileFlag('safetycar')
      })
    ],
    sprites: [
      picture('safetycar', [roof('XXXX....'), roof('....XXXX')], { W: white, X: yellow })
    ]
  }
}

export function breathingLastLap(): LayerParts {
  const inks = { X: white, x: fade(white, 0.5), K: BLACK }
  return {
    effects: [
      looped('lastlap', 800, { id: FLAG_LAYER_IDS.lastlap, ...COVER, ...whileFlag('lastlap') })
    ],
    sprites: [picture('lastlap', [letteredRows('1', 'X', 'K'), letteredRows('1', 'x', 'K')], inks)]
  }
}

export function sectorColumns({ width }: PanelSize): (sector: number, x: number) => boolean {
  const gap = width >= WIDTH_WITH_GAPS ? 1 : 0
  const start = (sector: number): number =>
    Math.round((sector * (width + gap)) / SECTOR_YELLOWS.length)
  return (sector, x) => x >= start(sector) && x < start(sector + 1) - gap
}

export function sectorBars(panel: PanelSize): LayerParts {
  const { width, height } = panel
  const holds = sectorColumns(panel)
  const map: LedEffect = maskOf(width, height, (x) =>
    SECTOR_YELLOWS.some((_, sector) => holds(sector, x))
  )
  return layers(
    solid('Sector map', FAINT_YELLOW, map, whenOn(ANY_SECTOR_YELLOW)),
    ...SECTOR_YELLOWS.map((binding, sector) =>
      solid(
        `Sector ${sector + 1}`,
        yellow,
        maskOf(width, height, (x) => holds(sector, x)),
        whenOn(binding)
      )
    )
  )
}
