import type { LedEffect } from '@shared/configuration-schema'
import { FLAG_COLORS } from '../color-schemes'
import { panelFlag, type BasicLook } from '../flag-basics'
import { FLAG_STACK, type SetFlag } from '../flag-looks'
import {
  BEAT_MS,
  FLAG_INKS,
  FLAG_LAYER_IDS,
  HALF_MS,
  isPlain,
  whileFlag,
  type PlainFlag
} from '../flag-signs'
import { COVER, solid, still } from '../layer-parts'
import type { LayerParts, PanelSize } from '../library-types'
import { drawnRows } from '../picture-parts'
import { onSheets } from '../picture-sheets'
import { largestFace } from './panel-parts'

export type SmallFlag = Exclude<SetFlag, 'sectors'>
export type SmallSign = Exclude<SmallFlag, PlainFlag>

const ROOF_LIGHTS_MS = 520
const SMALLEST_DISC = 0.75
const SHORTEST_SIDE = 3

type Letter = (x: number, y: number, panel: PanelSize) => string

function pastDiagonal(x: number, y: number, { width, height }: PanelSize): number {
  const past = (2 * x + 1) * height + (2 * y + 1) * width - 2 * width * height
  return Math.abs(past) <= Math.min(width, height) ? 0 : Math.sign(past)
}

function alongside(x: number, y: number, { width, height }: PanelSize): number {
  return width >= height ? x : y
}

function pastMiddle(x: number, y: number, panel: PanelSize): number {
  const length = Math.max(panel.width, panel.height)
  return Math.sign(2 * alongside(x, y, panel) + 1 - length)
}

function isNarrow({ width, height }: PanelSize): boolean {
  return Math.min(width, height) < SHORTEST_SIDE
}

function fromMiddle(at: number, length: number): number {
  return Math.abs((2 * at + 1) / length - 1)
}

function fromMiddleAlong(x: number, y: number, panel: PanelSize): number {
  return fromMiddle(alongside(x, y, panel), Math.max(panel.width, panel.height))
}

const ART = {
  diagonal: (x, y, panel) => (pastDiagonal(x, y, panel) === 0 ? 'K' : 'Y'),
  upper: (x, y, panel) => (pastDiagonal(x, y, panel) < 0 ? 'Y' : 'K'),
  lower: (x, y, panel) => (pastDiagonal(x, y, panel) > 0 ? 'Y' : 'K'),
  blackwhite: (x, y, panel) => 'KdW'[pastDiagonal(x, y, panel) + 1] ?? 'K',
  chequer: (x, y, { width, height }) => {
    const cell = Math.max(1, Math.round(Math.min(width, height) / 4))
    return (Math.floor(x / cell) + Math.floor(y / cell)) % 2 ? 'K' : 'W'
  },
  meatball: (x, y, { width, height }) => {
    const radius = Math.max(Math.min(width, height) / 2 - 0.4, SMALLEST_DISC)
    return Math.hypot(x - (width - 1) / 2, y - (height - 1) / 2) <= radius ? 'O' : 'K'
  },
  black: (x, y, panel) => {
    const { width, height } = panel
    const last = Math.max(width, height) - 1
    const atEnd = alongside(x, y, panel) % last === 0
    const atSide = x % (width - 1) === 0 || y % (height - 1) === 0
    return (isNarrow(panel) ? atEnd : atSide) ? 'W' : 'K'
  },
  debris: (x, y, panel) => (alongside(x, y, panel) % 4 < 2 ? 'R' : 'Y'),
  fullcourse: (x, y, panel) => {
    const { width, height } = panel
    const far = isNarrow(panel)
      ? fromMiddleAlong(x, y, panel)
      : Math.max(fromMiddle(x, width), fromMiddle(y, height))
    return far <= 1 / 3 ? 'W' : 'Y'
  },
  furled: (x, y, panel) => (pastDiagonal(x, y, panel) === 0 ? 'K' : 'W'),
  disqualified: (x, y, panel) => {
    const { width, height } = panel
    if (isNarrow(panel)) {
      const far = fromMiddleAlong(x, y, panel)
      return far < 0.2 || far >= 0.75 ? 'W' : 'K'
    }
    const apart = Math.abs(fromMiddle(x, width) - fromMiddle(y, height))
    return apart * Math.min(width, height) < 1 ? 'W' : 'K'
  },
  roofStart: (x, y, panel) => (pastMiddle(x, y, panel) < 0 ? 'A' : 'K'),
  roofEnd: (x, y, panel) => (pastMiddle(x, y, panel) > 0 ? 'A' : 'K')
} as const satisfies Record<string, Letter>

type Art = keyof typeof ART

function inTurn(
  flag: SmallSign,
  [first, second]: readonly [Art, Art],
  otherId: string,
  periodMs: number
): LedEffect[] {
  const watch = whileFlag(flag)
  return [
    still(first, { id: FLAG_LAYER_IDS[flag], ...COVER, ...watch }),
    still(second, { id: otherId, blink_ms: periodMs, ...watch })
  ]
}

function signLayers(flag: SmallSign, look: BasicLook, panel: PanelSize): LedEffect[] {
  if (Math.max(panel.width, panel.height) < SHORTEST_SIDE) return []
  const blinks = look === 'classic'
  const id = FLAG_LAYER_IDS[flag]
  const base: LedEffect = { ...COVER, ...whileFlag(flag) }
  const beat: LedEffect = blinks ? { blink_ms: BEAT_MS } : {}
  switch (flag) {
    case 'dyellow':
      return blinks
        ? inTurn(flag, ['upper', 'lower'], 'Other half', HALF_MS * 2)
        : [still('diagonal', { id, ...base })]
    case 'safetycar':
      return blinks
        ? inTurn(flag, ['roofStart', 'roofEnd'], 'Roof lights', ROOF_LIGHTS_MS)
        : [solid(id, FLAG_COLORS.amber, base)]
    case 'lastlap':
    case 'onetogreen': {
      const font = largestFace(panel)
      const color = flag === 'lastlap' ? FLAG_COLORS.white : FLAG_COLORS.green
      return font ? [{ type: 'text', id, font, text: '1', color, ...base, ...beat }] : []
    }
    case 'debris':
      return [still(flag, { id, ...base })]
    default:
      return [still(flag, { id, ...base, ...beat })]
  }
}

function drawn(name: string, effects: readonly LedEffect[], size: PanelSize): LayerParts {
  return onSheets(effects, {
    name,
    size,
    inks: FLAG_INKS,
    drawingOf: ({ sprite }) => sprite as Art | undefined,
    draw: (art) => drawnRows(size.width, size.height, (x, y) => ART[art](x, y, size))
  })
}

export function smallFlag(flag: SmallSign, look: BasicLook, panel: PanelSize): LayerParts {
  return drawn(flag, signLayers(flag, look, panel), panel)
}

export function everySmallFlag(panel: PanelSize): LayerParts {
  const effects = FLAG_STACK.flatMap((flag): LedEffect[] => {
    if (flag === 'sectors') return []
    return isPlain(flag) ? panelFlag(flag, 'classic').effects : signLayers(flag, 'classic', panel)
  })
  return drawn('flags', effects, panel)
}
