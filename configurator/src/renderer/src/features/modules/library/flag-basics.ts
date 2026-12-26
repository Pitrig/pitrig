import type { LedEffect } from '@shared/configuration-schema'
import { FLAG_COLORS } from './color-schemes'
import {
  BEAT_MS,
  FLAG_INKS,
  FLAG_LAYER_IDS,
  HALF_MS,
  hasSecondSign,
  isPlain,
  LOWER_HALF,
  SECOND_SIGNS,
  signFrames,
  SIGNS,
  UPPER_HALF,
  whileFlag,
  type DrawnFlag
} from './flag-signs'
import { BLACK, COVER, layers, line, run, solid, still } from './layer-parts'
import type { LayerParts } from './library-types'
import { drawnRows, picture } from './picture-parts'
import {
  FEWEST_FOR_A_MARK,
  marked,
  pictureWidth,
  rowEnds,
  share,
  spread,
  wholeRow
} from './strip-moves'

export type BasicLook = 'classic' | 'steady'

function beatOf(look: BasicLook): LedEffect {
  return look === 'classic' ? { blink_ms: BEAT_MS } : {}
}

export function panelFlag(flag: DrawnFlag, look: BasicLook): LayerParts {
  const id = FLAG_LAYER_IDS[flag]
  const base: LedEffect = { ...COVER, ...whileFlag(flag) }
  if (isPlain(flag)) return layers(solid(id, FLAG_COLORS[flag], base, beatOf(look)))
  if (look === 'classic' && flag === 'dyellow') {
    return signFrames(flag, id, HALF_MS, [UPPER_HALF, LOWER_HALF], base)
  }
  if (look === 'classic' && hasSecondSign(flag)) {
    return signFrames(flag, id, BEAT_MS / 2, [SIGNS[flag], SECOND_SIGNS[flag]], base)
  }
  const beat = flag === 'debris' ? {} : beatOf(look)
  return {
    effects: [still(flag, { id, ...base, ...beat })],
    sprites: [picture(flag, [SIGNS[flag]], FLAG_INKS)]
  }
}

function sideOf(lamps: number, middlePart: number): number {
  const size = share(lamps, middlePart)
  return Math.floor((lamps - size) / 2)
}

function middle(lamps: number, part: number): LedEffect {
  const side = sideOf(lamps, part)
  return line(run(side, lamps - side * 2))
}

function rowOf(lamps: number, letter: (x: number) => string): string[] {
  return drawnRows(pictureWidth(lamps), 1, letter)
}

function blocksInTurn(
  ids: readonly [string, string],
  lamps: number,
  blocks: number,
  periodMs: number,
  flag: 'dyellow' | 'safetycar'
): LayerParts {
  const color = flag === 'dyellow' ? FLAG_COLORS.yellow : FLAG_COLORS.amber
  const count = Math.min(blocks, lamps)
  const edge = (block: number): number => Math.round((block * lamps) / count)
  const every = (odd: number): LedEffect =>
    line(
      ...Array.from({ length: count }, (_, block) => block)
        .filter((block) => block % 2 === odd && edge(block + 1) > edge(block))
        .map((block) => run(edge(block), edge(block + 1) - edge(block)))
    )
  const blink = { blink_ms: periodMs }
  return layers(
    solid(ids[0], color, every(0), COVER, blink, whileFlag(flag)),
    solid(ids[1], BLACK, every(1), { background_color: color }, blink, whileFlag(flag))
  )
}

function safetyCarRow(look: BasicLook, lamps: number, side: number): LayerParts {
  const id = FLAG_LAYER_IDS.safetycar
  const watch = whileFlag('safetycar')
  if (look === 'steady') {
    const where = side ? rowEnds(lamps, side) : wholeRow(lamps)
    return layers(solid(id, FLAG_COLORS.amber, COVER, where, watch))
  }
  if (!side) {
    const blocks = Math.min(32, Math.max(4, 2 * Math.round(lamps / 8)))
    return blocksInTurn([id, 'Roof lights'], lamps, blocks, 520, 'safetycar')
  }
  const size = Math.ceil(pictureWidth(lamps) / 4)
  const lit = [0, 1].map((turn) =>
    rowOf(lamps, (x) => ((Math.floor(x / size) + turn) % 2 ? 'A' : 'K'))
  )
  const clear = rowOf(lamps, () => '.')
  return signFrames('safetycar', id, 260, [...lit, clear, clear], {
    ...spread(lamps),
    ...watch
  })
}

export function stripFlag(
  flag: DrawnFlag,
  look: BasicLook,
  lamps: number,
  side = 0
): LayerParts {
  const id = FLAG_LAYER_IDS[flag]
  const watch = whileFlag(flag)
  const beat = beatOf(look)
  const base: LedEffect = { ...(side && look === 'classic' ? {} : COVER), ...watch, ...beat }
  const all = wholeRow(lamps)
  const half = Math.floor(lamps / 2)
  const white = FLAG_COLORS.white
  if (isPlain(flag)) {
    const where = side && look === 'steady' ? rowEnds(lamps, side) : all
    return layers(solid(id, FLAG_COLORS[flag], where, base))
  }
  switch (flag) {
    case 'dyellow': {
      if (look === 'classic') {
        return blocksInTurn([id, 'Other half'], lamps, 2, HALF_MS * 2, 'dyellow')
      }
      const size = Math.max(1, sideOf(lamps, 0.1))
      return layers(solid(id, FLAG_COLORS.yellow, COVER, rowEnds(lamps, size), watch))
    }
    case 'bluestripe':
      return marked(
        lamps,
        solid(id, FLAG_COLORS.blue, all, base),
        solid('Stripe', FLAG_COLORS.yellow, middle(lamps, 0.2), watch, beat)
      )
    case 'fullcourse':
      return marked(
        lamps,
        solid(id, FLAG_COLORS.yellow, all, base),
        solid('White middle', white, middle(lamps, 0.2), watch, beat)
      )
    case 'chequer': {
      const cells = lamps === 1 ? ['W'] : rowOf(lamps, (x) => ('KWWK'[x % 4] ?? 'K'))
      return {
        effects: [still(flag, { id, ...spread(lamps), ...base })],
        sprites: [picture(flag, [cells], FLAG_INKS)]
      }
    }
    case 'blackwhite': {
      const dark = half > 0 ? [solid('Dark half', BLACK, line(run(0, half)), watch)] : []
      return layers(solid(id, white, line(run(half, lamps - half)), base), ...dark)
    }
    case 'meatball': {
      const edge = lamps < FEWEST_FOR_A_MARK ? 0 : share(lamps, 0.25)
      return marked(
        lamps,
        solid(id, FLAG_COLORS.orange, line(run(edge, lamps - edge * 2)), base),
        solid('Dark ends', BLACK, rowEnds(lamps, edge), watch)
      )
    }
    case 'safetycar':
      return safetyCarRow(look, lamps, side)
    case 'lastlap':
      return layers(solid(id, white, middle(lamps, 0.3), base))
    case 'onetogreen':
      return layers(solid(id, FLAG_COLORS.green, middle(lamps, 0.3), base))
    case 'furled':
      return marked(
        lamps,
        solid(id, white, all, base),
        solid('Dark middle', BLACK, middle(lamps, 0.3), watch)
      )
    case 'disqualified': {
      const edge = Math.min(2, share(lamps, 0.2))
      const { parts = [] } = lamps > 4 ? middle(lamps, 0.2) : {}
      return layers(
        solid('Dark field', BLACK, all, watch),
        solid(id, white, line(run(0, edge), ...parts, run(lamps - edge, edge)), base)
      )
    }
    case 'black': {
      const field = solid('Dark field', BLACK, line(run(2, lamps - 4)), watch)
      const ends = rowEnds(lamps, Math.min(2, share(lamps, 0.2)))
      return layers(solid(id, white, ends, base), ...(lamps > 4 ? [field] : []))
    }
    case 'debris': {
      const stripes = rowOf(lamps, (x) => (x % 4 < 2 ? 'R' : 'Y'))
      return {
        effects: [still(flag, { id, ...COVER, ...spread(lamps), ...watch })],
        sprites: [picture(flag, [stripes], FLAG_INKS)]
      }
    }
  }
}
