import type { LedEffect } from '@shared/configuration-schema'
import { FLAG_COLORS } from './color-schemes'
import { lookOf, type SetFlag, type SetLook } from './flag-looks'
import { sectorBars, wavingChequer, wavingCloth } from './flag-panel-art'
import {
  BEAT_MS,
  CLEAR_ROWS,
  DARK_ROWS,
  FLAG_INKS,
  FLAG_LAYER_IDS,
  HALF_MS,
  isBoard,
  isPlain,
  LOWER_HALF,
  signFrames,
  SIGNS,
  UPPER_HALF,
  whileFlag,
  type DrawnFlag,
  type PlainFlag
} from './flag-signs'
import { BLACK, COVER, joined, layers, looped, motion, solid, without } from './layer-parts'
import type { LayerParts, PanelSize } from './library-types'
import { frameMove, panelMove, panelVeil, type MovingLayer, type PanelMove } from './look-moves'
import { maskOf, picture } from './picture-parts'
import { iconLayer } from './set-icons'

type PlainSign = Exclude<DrawnFlag, PlainFlag | 'dyellow' | 'bluestripe'>

const SLOW_BLINK: LedEffect = { blink_ms: 2000 }
const BEAT: LedEffect = { blink_ms: BEAT_MS }
const PULSE_MS = 1000
const RING = maskOf(8, 8, (x, y) => x % 7 === 0 || y % 7 === 0)
const ROOF = maskOf(8, 8, (_x, y) => y > 5)

const SHORT_NAMES: Readonly<Record<PlainSign, string>> = {
  chequer: 'Chequer',
  blackwhite: 'Warning',
  meatball: 'Meatball',
  black: 'Black',
  debris: 'Debris',
  safetycar: 'Safety',
  lastlap: 'Last lap',
  fullcourse: 'Course',
  onetogreen: 'To green',
  furled: 'Furled',
  disqualified: 'DSQ'
}

const GLOWS: Readonly<Record<PlainSign, { inks: string; color: keyof typeof FLAG_COLORS }>> = {
  chequer: { inks: 'W', color: 'white' },
  blackwhite: { inks: 'Wd', color: 'white' },
  meatball: { inks: 'O', color: 'orange' },
  black: { inks: 'W', color: 'white' },
  debris: { inks: 'Y', color: 'yellow' },
  safetycar: { inks: 'Y', color: 'yellow' },
  lastlap: { inks: 'W', color: 'white' },
  fullcourse: { inks: 'Y', color: 'yellow' },
  onetogreen: { inks: 'G', color: 'green' },
  furled: { inks: 'W', color: 'white' },
  disqualified: { inks: 'W', color: 'white' }
}

const LONG_SHOWN: readonly SetFlag[] = ['safetycar', 'fullcourse', 'lastlap', 'onetogreen']

export function lightName(flag: PlainSign): string {
  return `${SHORT_NAMES[flag]} light`
}

export function movingLayer(id: string, move: MovingLayer, ...more: LedEffect[]): LayerParts {
  return {
    effects: [Object.assign({}, move.layer, { id }, ...more) as LedEffect],
    sprites: move.sprite ? [move.sprite] : []
  }
}

export function sectorLook(
  { effects }: LayerParts,
  look: SetLook,
  shared: boolean,
  field: boolean
): LayerParts {
  const [map = {}, ...zones] = effects
  const ground = shared && field ? without(map, 'panel_mask') : map
  const paced = (more: LedEffect, list: readonly LedEffect[]): LedEffect[] =>
    list.map((effect) => ({ ...effect, ...more }))
  if (look === 'pulse') {
    const pulse: LedEffect = { type: 'animation', animation: 'pulse', speed_ms: PULSE_MS, ...COVER }
    return layers(ground, ...paced(pulse, zones))
  }
  const pace = look === 'classic' ? BEAT : shared ? SLOW_BLINK : {}
  return shared ? layers(...paced(pace, [ground, ...zones])) : layers(map, ...paced(pace, zones))
}

function plainPanel(
  flag: PlainFlag,
  look: SetLook,
  id: string,
  watch: LedEffect,
  shared: boolean
): LayerParts {
  const color = FLAG_COLORS[flag]
  const cover = shared ? {} : COVER
  const ring = shared ? RING : {}
  switch (look) {
    case 'classic':
      return layers(solid(id, color, cover, BEAT, watch))
    case 'steady':
      return layers(solid(id, color, COVER, ring, watch))
    case 'wave':
      return wavingCloth(flag)
    case 'pulse':
      return layers(motion(id, 'pulse', color, PULSE_MS, COVER, ring, watch))
    case 'frame':
      return movingLayer(id, frameMove(color, shared ? 'open' : 'lit'), watch)
    case 'sign':
      return layers(iconLayer(id, 'stop', watch, cover, { blink_ms: 660 }))
    case 'stripe':
      return layers(iconLayer(FLAG_LAYER_IDS.bluestripe, 'bluestripe', watch, BEAT))
    default: {
      const flashing = look === 'double' || look === 'halves'
      return movingLayer(id, panelMove(look, color), flashing ? cover : COVER, watch)
    }
  }
}

function runningDebris(id: string, watch: LedEffect): LayerParts {
  const frames = [0, 1, 2, 3].map((shift) =>
    SIGNS.debris.map((row) => row.slice(4 - shift) + row.slice(0, 4 - shift))
  )
  return {
    effects: [looped('debris', 120, { id, ...COVER, ...watch })],
    sprites: [picture('debris', frames, FLAG_INKS)]
  }
}

function signPanel(
  flag: PlainSign,
  look: SetLook,
  id: string,
  watch: LedEffect,
  shared: boolean
): LayerParts {
  const light = lightName(flag)
  const board = isBoard(flag)
  if (look === 'wave') return wavingChequer()
  if (look === 'pulse') {
    const { inks, color } = GLOWS[flag]
    const glowing = maskOf(8, 8, (x, y) => inks.includes(SIGNS[flag][y]?.[x] ?? ' '))
    return layers(
      iconLayer(id, flag, watch),
      motion(light, 'pulse', FLAG_COLORS[color], PULSE_MS, glowing, COVER, watch)
    )
  }
  if (look === 'halves') {
    if (board) {
      const blink = { blink_ms: 560 }
      return layers(iconLayer(id, `${flag}A`, watch), iconLayer(light, 'roof', watch, blink))
    }
    const turned = flag === 'debris' ? 'debrisB' : flag === 'chequer' ? 'chequerB' : 'blackwhiteB'
    return layers(iconLayer(id, turned, watch), iconLayer(light, flag, watch, BEAT))
  }
  if (look === 'frame') return movingLayer(id, frameMove(FLAG_COLORS.white, 'dark'), watch)
  if (look === 'stripes' && flag === 'debris') return runningDebris(id, watch)
  if (look === 'classic' && !shared && board) {
    return layers(
      iconLayer(id, `${flag}B`, watch),
      solid(light, FLAG_COLORS.yellow, ROOF, BEAT, watch)
    )
  }
  if (look === 'classic' && !shared && flag === 'onetogreen') {
    return layers(iconLayer(id, 'onetogreenB', watch), iconLayer(light, flag, watch, BEAT))
  }
  if (look !== 'classic' && look !== 'steady') {
    const veil = panelVeil(look as PanelMove)
    return joined(
      layers(iconLayer(id, flag, watch)),
      movingLayer(light, veil, board ? ROOF : {}, watch)
    )
  }
  const quick = look === 'classic' && !LONG_SHOWN.includes(flag)
  const pace = shared && !quick ? SLOW_BLINK : look === 'classic' ? BEAT : {}
  return layers(iconLayer(id, flag, watch, pace))
}

function doubleYellow(look: SetLook, id: string, watch: LedEffect, shared: boolean): LayerParts {
  const upper = UPPER_HALF
  const lower = LOWER_HALF
  if (look === 'steady') return layers(iconLayer(id, 'dyellow', watch, shared ? SLOW_BLINK : {}))
  if (look === 'double') {
    const gap = shared ? CLEAR_ROWS : DARK_ROWS
    const frames = [upper, gap, upper, gap, lower, gap, lower, gap]
    return signFrames('dyellow', id, 130, frames, watch)
  }
  if (look === 'pulse') {
    return {
      effects: [looped('dyellow', 460, { id, ...COVER, ...watch })],
      sprites: [picture('dyellow', [upper, lower], FLAG_INKS)]
    }
  }
  if (shared) {
    return signFrames('dyellow', id, HALF_MS, [upper, lower, CLEAR_ROWS, CLEAR_ROWS], watch)
  }
  const blink = { blink_ms: HALF_MS * 2 }
  const above = maskOf(8, 8, (x, y) => x + y < 7)
  const below = maskOf(8, 8, (x, y) => x + y > 7)
  return layers(
    solid(id, FLAG_COLORS.yellow, COVER, above, blink, watch),
    solid('Other half', BLACK, { background_color: FLAG_COLORS.yellow }, below, blink, watch)
  )
}

export function panelFlagLook(
  flag: SetFlag,
  wanted: SetLook,
  shared: boolean,
  panel: PanelSize
): LayerParts {
  const look = lookOf('panel', flag, wanted)
  if (flag === 'sectors') return sectorLook(sectorBars(panel), look, shared, true)
  const id = FLAG_LAYER_IDS[flag]
  const watch = whileFlag(flag)
  if (flag === 'dyellow') return doubleYellow(look, id, watch, shared)
  if (isPlain(flag)) return plainPanel(flag, look, id, watch, shared)
  return signPanel(flag, look, id, watch, shared)
}
