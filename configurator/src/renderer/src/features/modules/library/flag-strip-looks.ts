import type { LedEffect } from '@shared/configuration-schema'
import { FLAG_COLORS } from './color-schemes'
import { stripFlag } from './flag-basics'
import { lookOf, type SetFlag, type SetLook } from './flag-looks'
import { clothSpeed } from './flag-panel-art'
import { lightName, movingLayer } from './flag-panel-looks'
import { BEAT_MS, FLAG_LAYER_IDS, isPlain, whileFlag, type PlainFlag } from './flag-signs'
import {
  debrisRow,
  doubleYellowRow,
  lastLapComet,
  meatballRow,
  runningChequer,
  safetyCarRoof,
  sectorRow,
  wavingRow
} from './flag-strip-art'
import { COVER, joined, layers, line, motion, run, solid } from './layer-parts'
import type { LayerParts } from './library-types'
import type { MovingLayer } from './look-moves'
import { stripMove, stripVeil, type StripMove } from './strip-moves'

const QUIET_LOOKS: readonly SetLook[] = ['steady', 'pulse', 'frame']
const PULSE_MS = 1000
const SLOW_BLINK: LedEffect = { blink_ms: 2000 }

const SECOND_HALVES: Readonly<Record<PlainFlag | 'chequer' | 'blackwhite', string>> = {
  green: 'Green half 2',
  white: 'White half 2',
  blue: 'Blue half 2',
  yellow: 'Yellow half 2',
  red: 'Red half 2',
  chequer: 'Chequer half 2',
  blackwhite: 'Warning half 2'
}

function readyRow(flag: SetFlag, look: SetLook, lamps: number): LayerParts | undefined {
  if (look === 'wave') {
    if (flag === 'chequer') return runningChequer(lamps)
    if (flag === 'lastlap') return lastLapComet(lamps)
    return isPlain(flag) ? wavingRow(flag, lamps) : undefined
  }
  if (look === 'pulse') {
    if (flag === 'dyellow') return doubleYellowRow(lamps)
    if (flag === 'meatball') return meatballRow(lamps)
    return flag === 'safetycar' ? safetyCarRoof(lamps) : undefined
  }
  return look === 'stripes' && flag === 'debris' ? debrisRow(lamps) : undefined
}

function movingRows(
  flag: PlainFlag | 'chequer' | 'blackwhite',
  moves: readonly MovingLayer[],
  ground: LedEffect
): LayerParts {
  const watch = whileFlag(flag)
  return joined(
    ...moves.map((move, index) =>
      index > 0
        ? movingLayer(SECOND_HALVES[flag], move, watch)
        : movingLayer(FLAG_LAYER_IDS[flag], move, move.sprite ? ground : {}, watch)
    )
  )
}

function sectorLook({ effects }: LayerParts, look: SetLook, shared: boolean): LayerParts {
  const [map = {}, ...zones] = effects
  const paced = (more: LedEffect, list: readonly LedEffect[]): LedEffect[] =>
    list.map((effect) => ({ ...effect, ...more }))
  if (look === 'pulse') {
    const pulse: LedEffect = { type: 'animation', animation: 'pulse', speed_ms: PULSE_MS, ...COVER }
    return layers(map, ...paced(pulse, zones))
  }
  const pace = look === 'classic' ? { blink_ms: BEAT_MS } : shared ? SLOW_BLINK : {}
  return layers(...(shared ? paced(pace, [map]) : [map]), ...paced(pace, zones))
}

export function stripFlagLook(
  flag: SetFlag,
  wanted: SetLook,
  lamps: number,
  side: number
): LayerParts {
  const look = lookOf('strip', flag, wanted)
  if (flag === 'sectors') return sectorLook(sectorRow(lamps), look, side > 0)
  const ready = readyRow(flag, look, lamps)
  if (ready) return ready
  if (look === 'stripe') return stripFlag('bluestripe', 'classic', lamps, side)
  if (look === 'classic' || look === 'steady') return stripFlag(flag, look, lamps, side)
  if (isPlain(flag)) {
    const edge = QUIET_LOOKS.includes(look) ? side : 0
    const moves = stripMove(look as StripMove, FLAG_COLORS[flag], lamps, edge)
    return movingRows(flag, moves, side && look === 'double' ? {} : COVER)
  }
  if (look === 'halves' && (flag === 'chequer' || flag === 'blackwhite')) {
    return movingRows(flag, stripMove('halves', FLAG_COLORS.white, lamps), {})
  }
  const still = stripFlag(flag, 'steady', lamps)
  if (look === 'pulse') {
    return layers(
      ...still.effects.map(
        (effect): LedEffect => ({
          ...effect,
          type: 'animation',
          animation: 'pulse',
          speed_ms: PULSE_MS
        })
      )
    )
  }
  if (flag === 'dyellow') return still
  return joined(still, movingLayer(lightName(flag), stripVeil(lamps), whileFlag(flag)))
}

export function sideFlagLook(
  flag: SetFlag,
  wanted: SetLook,
  lamps: number,
  side: number
): LayerParts {
  if (!isPlain(flag)) return stripFlagLook(flag, wanted, lamps, side)
  const look = lookOf('strip', flag, wanted)
  const watch = whileFlag(flag)
  const id = FLAG_LAYER_IDS[flag]
  const color = FLAG_COLORS[flag]
  const ends: LedEffect = {
    parts: [run(0, side), run(lamps - side, side, true)],
    layout: 'each'
  }
  if (look === 'wave') {
    return layers(motion(id, 'pulse', color, clothSpeed(flag) * 8, COVER, ends, watch))
  }
  if (look !== 'classic' && look !== 'steady' && look !== 'stripe') {
    return movingRows(flag, stripMove(look as StripMove, color, lamps, side), COVER)
  }
  const beat: LedEffect = look === 'steady' ? {} : { blink_ms: BEAT_MS }
  const field = solid(id, color, beat, COVER, ends, watch)
  if (look !== 'stripe') return layers(field)
  const middles = line(run(1, 1), run(lamps - 2, 1))
  return layers(field, solid('Stripe', FLAG_COLORS.yellow, middles, beat, watch))
}
