import type { LedSpriteConfiguration, RgbColor } from '@shared/configuration-schema'
import { whenNoGame } from '../../no-game'
import { clamp, noGame } from '../demo-values'
import { ICON_ART, relettered } from '../icon-art'
import { COVER, layers, looped, motion } from '../layer-parts'
import { panelItem, type NamedId, type PanelItem } from '../library-item'
import { drawnRows, noise, picture, shaded, TURN, wave } from '../picture-parts'

const FRAMES = 16
const RAIN_FROM = [0, 6, 11, 3, 14, 8, 1, 10] as const

type Level = (x: number, y: number, phase: number, frame: number) => number

function fromCentre(x: number, y: number): number {
  return Math.hypot(x - 3.5, y - 3.5)
}

function smoothNoise(x: number, y: number, period: number): number {
  const [left, top] = [Math.floor(x), Math.floor(y)]
  const [across, down] = [x - left, y - top]
  const at = (column: number, row: number): number =>
    noise(column, ((row % period) + period) % period)
  const between = (row: number): number =>
    at(left, row) + (at(left + 1, row) - at(left, row)) * across
  return between(top) + (between(top + 1) - between(top)) * down
}

const plasma: Level = (x, y, phase) =>
  0.5 +
  0.22 * Math.sin(TURN * (x / 9 + phase)) +
  0.2 * Math.sin(TURN * (y / 8 - phase)) +
  0.16 * Math.sin(TURN * ((x + y) / 11 + 2 * phase))

const fire: Level = (x, y, _phase, frame) =>
  clamp(
    ((y + 1) / 8) * 0.95 -
      0.52 +
      0.95 * smoothNoise(x * 0.8 + 3, (y + frame) * 0.5, 8) -
      Math.abs(x - 3.5) * 0.05
  )

const ripple: Level = (x, y, phase) => wave(fromCentre(x, y) / 4.2 - phase) ** 1.6

const digitalRain: Level = (x, y, _phase, frame) => {
  const behind = (((frame + (RAIN_FROM[x] ?? 0) - y) % FRAMES) + FRAMES) % FRAMES
  if (behind === 0) return 1
  return behind < 7 ? 0.72 - behind * 0.1 : 0
}

const radar: Level = (x, y, phase) => {
  if (fromCentre(x, y) > 4.4) return 0
  const angle = (Math.atan2(y - 3.5, x - 3.5) / TURN + 1) % 1
  const behind = (((phase - angle) % 1) + 1) % 1
  return behind < 0.42 ? (1 - behind / 0.42) ** 1.5 * 0.92 + 0.04 : 0.04
}

const starfield: Level = (x, y, phase) =>
  Math.max(
    ...Array.from({ length: 9 }, (_, star) => {
      const angle = noise(star, 3) * TURN
      const age = (phase + noise(star, 9)) % 1
      const reach = 0.4 + age * age * 6
      const away = Math.hypot(
        x - 3.5 - reach * Math.cos(angle),
        y - 3.5 - reach * Math.sin(angle)
      )
      return clamp(1.35 - away) * clamp(0.25 + age * 1.8)
    })
  )

const purpleChequer: Level = (x, y, phase) => {
  const light = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 1
  const glow = 0.3 * Math.cos(TURN * ((x + y) / 15 - phase))
  return clamp((light ? 0.68 : 0.12) + glow * (light ? 1 : 0.35))
}

function shadedItem(
  id: NamedId<'modules.library.panel'>,
  sprite: string,
  layer: string,
  speedMs: number,
  colors: readonly RgbColor[],
  level: Level,
  frames = FRAMES
): PanelItem {
  return panelItem(
    id,
    'idle',
    () => ({
      effects: [looped(sprite, speedMs, { id: layer, ...whenNoGame() })],
      sprites: [shaded({ id: sprite, width: 8, height: 8, frames, colors }, level)]
    }),
    noGame
  )
}

function equalizer(): LedSpriteConfiguration {
  const frames = Array.from({ length: FRAMES }, (_, frame) => {
    const turn = frame / FRAMES
    const heights = Array.from({ length: 8 }, (_column, x) => {
      const slow = 1 + Math.sin(TURN * (turn + noise(x, 1)))
      const fast = 0.55 + 0.45 * Math.sin(TURN * (2 * turn + noise(x, 7)))
      return Math.round(1.4 + 3.1 * slow * fast)
    })
    return drawnRows(8, 8, (x, y) => {
      if (8 - y > (heights[x] ?? 0)) return '.'
      return y < 2 ? 'r' : y < 4 ? 'y' : 'g'
    })
  })
  return picture('eq', frames, { g: '#00C853', y: '#FFD600', r: '#FF2D95' })
}

function beatingHeart(): LedSpriteConfiguration {
  const full = ICON_ART.heart
  const half = relettered(full, { X: 'x' })
  const quiet = relettered(full, { X: 'y' })
  return picture('heart', [full, full, half, full, half, quiet, quiet, quiet, quiet], {
    X: '#FF2D6B',
    x: '#A1123F',
    y: '#5E0A26'
  })
}

export const IDLE_ITEMS: readonly PanelItem[] = [
  panelItem(
    'rainbow',
    'idle',
    () => layers(motion('Rainbow', 'rainbow', '#FFFFFF', 4000, whenNoGame())),
    noGame,
    { anySize: true }
  ),
  shadedItem(
    'plasma',
    'plasma',
    'Plasma',
    210,
    ['#1E0626', '#9C1EF0', '#D02EFE', '#FF5AB4'],
    plasma
  ),
  shadedItem(
    'fire',
    'fire',
    'Fire',
    105,
    ['#000000', '#7A0E00', '#E03A00', '#FF8A00', '#FFD75A'],
    fire
  ),
  shadedItem('ripple', 'ripple', 'Ripples', 130, ['#020817', '#0F5BD8', '#7FE3FF'], ripple, 12),
  shadedItem(
    'digitalRain',
    'code',
    'Digital rain',
    110,
    ['#000000', '#006B2B', '#00E05A', '#D8FFE6'],
    digitalRain
  ),
  panelItem(
    'equalizer',
    'idle',
    () => ({
      effects: [looped('eq', 120, { id: 'Equalizer', ...COVER, ...whenNoGame() })],
      sprites: [equalizer()]
    }),
    noGame
  ),
  shadedItem('radar', 'radar', 'Radar', 150, ['#00140A', '#00C853', '#D9FFE8'], radar),
  shadedItem('starfield', 'stars', 'Stars', 100, ['#03020C', '#6C5BB0', '#FFFFFF'], starfield),
  panelItem(
    'heart',
    'idle',
    () => ({
      effects: [looped('heart', 140, { id: 'Heart', ...COVER, ...whenNoGame() })],
      sprites: [beatingHeart()]
    }),
    noGame
  ),
  shadedItem(
    'purpleChequer',
    'cw',
    'Purple chequer',
    140,
    ['#240533', '#B428F0', '#E05CFE'],
    purpleChequer
  )
]
