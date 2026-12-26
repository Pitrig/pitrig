import type { LedEffect } from '@shared/configuration-schema'
import { FLAG_COLORS } from './color-schemes'
import { letteredRows } from './icon-art'
import { BLACK, fade, looped, whenOn } from './layer-parts'
import type { LayerParts } from './library-types'
import { drawnRows, picture, type Inks, type Rows } from './picture-parts'

export type PlainFlag = 'green' | 'yellow' | 'blue' | 'white' | 'red'
export type SignFlag =
  | 'dyellow'
  | 'bluestripe'
  | 'chequer'
  | 'blackwhite'
  | 'meatball'
  | 'black'
  | 'debris'
  | 'safetycar'
  | 'lastlap'
  | 'fullcourse'
  | 'onetogreen'
  | 'furled'
  | 'disqualified'
export type BoardFlag = 'safetycar' | 'fullcourse'
export type DrawnFlag = PlainFlag | SignFlag
export type FlagId = DrawnFlag | 'sectors'

export const BEAT_MS = 500
export const HALF_MS = 230
const GREEN_HOLD_MS = 3000

export const FLAG_INKS: Inks = {
  W: FLAG_COLORS.white,
  K: BLACK,
  R: FLAG_COLORS.red,
  Y: FLAG_COLORS.yellow,
  B: FLAG_COLORS.blue,
  G: FLAG_COLORS.green,
  O: FLAG_COLORS.orange,
  A: FLAG_COLORS.amber,
  d: fade(FLAG_COLORS.white, 0.3)
}

function sign(letter: (x: number, y: number) => string): string[] {
  return drawnRows(8, 8, letter)
}

export const BOARD_LETTERS: Readonly<Record<BoardFlag, string>> = {
  safetycar: 'SC',
  fullcourse: 'FC'
}

export function letteredBoard(flag: BoardFlag, lamps: string): string[] {
  const letters = letteredRows(BOARD_LETTERS[flag], 'K', 'W').slice(1, 6)
  return [...letters, 'KKKKKKKK', lamps, lamps]
}

const DISC: Rows = [
  '..OOOO..', '.OOOOOO.', 'OOOOOOOO', 'OOOOOOOO',
  'OOOOOOOO', 'OOOOOOOO', '.OOOOOO.', '..OOOO..'
]

export const CLEAR_ROWS: Rows = sign(() => '.')
export const DARK_ROWS: Rows = sign(() => 'K')

export const UPPER_HALF: Rows = sign((x, y) => (x + y < 7 ? 'Y' : 'K'))
export const LOWER_HALF: Rows = sign((x, y) => (x + y > 7 ? 'Y' : 'K'))

export const SIGNS: Readonly<Record<SignFlag, Rows>> = {
  dyellow: sign((x, y) => (x + y === 7 ? 'K' : 'Y')),
  bluestripe: sign((x, y) => (Math.abs(x + y - 7) < 2 ? 'Y' : 'B')),
  chequer: sign((x, y) => (((x >> 1) + (y >> 1)) % 2 ? 'K' : 'W')),
  blackwhite: sign((x, y) => (x + y < 7 ? 'K' : x + y === 7 ? 'd' : 'W')),
  meatball: DISC.map((row) => row.replaceAll('.', 'K')),
  black: sign((x, y) => (x % 7 === 0 || y % 7 === 0 ? 'W' : 'K')),
  debris: sign((x) => (x % 4 < 2 ? 'R' : 'Y')),
  safetycar: letteredBoard('safetycar', 'YYYYYYYY'),
  lastlap: letteredRows('1', 'W', 'K'),
  fullcourse: letteredBoard('fullcourse', 'YYYYYYYY'),
  onetogreen: letteredRows('1', 'K', 'G'),
  furled: sign((x, y) => (Math.abs(x + y - 7) < 2 ? 'K' : 'W')),
  disqualified: sign((x, y) => (Math.abs(x - y) < 2 || Math.abs(x + y - 7) < 2 ? 'W' : 'K'))
}

export const SECOND_SIGNS = {
  safetycar: letteredBoard('safetycar', 'KKKKKKKK'),
  fullcourse: letteredBoard('fullcourse', 'KKKKKKKK'),
  onetogreen: letteredRows('1', 'G', 'K')
} as const satisfies Partial<Record<SignFlag, Rows>>

export function hasSecondSign(flag: DrawnFlag): flag is keyof typeof SECOND_SIGNS {
  return flag in SECOND_SIGNS
}

export function isBoard(flag: FlagId): flag is BoardFlag {
  return flag in BOARD_LETTERS
}

const PLAIN_FLAGS: readonly string[] = ['green', 'yellow', 'blue', 'white', 'red']

export function isPlain(flag: FlagId): flag is PlainFlag {
  return PLAIN_FLAGS.includes(flag)
}

export const FLAG_BINDINGS: Readonly<Record<DrawnFlag, string>> = {
  green: 'session.flag.green',
  yellow: 'session.flag.yellow',
  dyellow: 'session.flag.double_yellow',
  blue: 'session.flag.blue',
  bluestripe: 'session.flag.blue',
  white: 'session.flag.white',
  red: 'session.flag.red',
  chequer: 'session.flag.checkered',
  blackwhite: 'session.flag.black_white',
  meatball: 'session.flag.black_orange',
  black: 'session.flag.black',
  debris: 'session.flag.debris',
  safetycar: 'session.safety_car',
  lastlap: 'session.flag.final_lap',
  fullcourse: 'session.flag.full_course_yellow',
  onetogreen: 'session.flag.one_to_green',
  furled: 'session.flag.furled_black',
  disqualified: 'session.flag.disqualified'
}

export const FLAG_LAYER_IDS: Readonly<Record<DrawnFlag, string>> = {
  green: 'Green flag',
  yellow: 'Yellow flag',
  dyellow: 'Double yellow',
  blue: 'Blue flag',
  bluestripe: 'Striped blue',
  white: 'White flag',
  red: 'Red flag',
  chequer: 'Chequered',
  blackwhite: 'Warning flag',
  meatball: 'Meatball',
  black: 'Black flag',
  debris: 'Debris',
  safetycar: 'Safety car',
  lastlap: 'Last lap',
  fullcourse: 'Full course',
  onetogreen: 'One to green',
  furled: 'Furled black',
  disqualified: 'Disqualified'
}

export function whileFlag(flag: DrawnFlag): LedEffect {
  return {
    ...whenOn(FLAG_BINDINGS[flag]),
    ...(flag === 'green' ? { hold_ms: GREEN_HOLD_MS } : {})
  }
}

export function signFrames(
  sprite: string,
  id: string,
  speedMs: number,
  frames: readonly Rows[],
  more: LedEffect
): LayerParts {
  return {
    effects: [looped(sprite, speedMs, { id, sprite_blend: false, ...more })],
    sprites: [picture(sprite, frames, FLAG_INKS)]
  }
}
