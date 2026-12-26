import { drawnRows, type Rows } from './picture-parts'

export const ICON_ART = {
  abs: [
    '.XXXXXX.', 'X......X', 'X..WW..X', 'X..WW..X',
    'X..WW..X', 'X......X', 'X..WW..X', '.XXXXXX.'
  ],
  tc: [
    '..XXXX..', '.X....X.', 'XXXXXXXX', 'XWXXXXWX',
    'XX....XX', '..W..W..', '.W..W...', '..W..W..'
  ],
  pit: [
    'XXXXXXXX', 'XXWWWXXX', 'XXWXXWXX', 'XXWXXWXX',
    'XXWWWXXX', 'XXWXXXXX', 'XXWXXXXX', 'XXXXXXXX'
  ],
  fuel: [
    'XXXXX.X.', 'X---X..X', 'X---X..X', 'XXXXX..X',
    'XXXXXX.X', 'XXXXXX.X', 'XXXXX.X.', 'XXXXX...'
  ],
  bolt: [
    '....XX..', '...XX...', '..XX....', '.XXXXXX.',
    '.XXXXXX.', '....XX..', '...XX...', '..XX....'
  ],
  wrench: [
    '....XX..', '...XX...', '...XX..X', '...XXXXX',
    '..XXXXX.', '.XXX....', 'XXX.....', 'XX......'
  ],
  heat: [
    '...WW...', '..W..W..', '..W..W..', '..WXXW..',
    '..WXXW..', '.WXXXXW.', '.WXXXXW.', '..WWWW..'
  ],
  cross: [
    'XX....XX', 'XXX..XXX', '.XXXXXX.', '..XXXX..',
    '..XXXX..', '.XXXXXX.', 'XXX..XXX', 'XX....XX'
  ],
  up: [
    '...XX...', '..XXXX..', '.XXXXXX.', 'XXXXXXXX',
    '...XX...', '...XX...', '...XX...', '...XX...'
  ],
  warn: [
    '...XX...', '..X..X..', '..XWWX..', '.X.WW.X.',
    '.X.WW.X.', 'X......X', 'X..WW..X', 'XXXXXXXX'
  ],
  cup: [
    'XXXXXXXX', 'X.XXXX.X', 'X.XXXX.X', '.XXXXXX.',
    '..XXXX..', '...XX...', '...XX...', '..XXXX..'
  ],
  tyre: [
    '..XXXX..', '.X-XX-X.', 'X-xxxx-X', 'XXx--xXX',
    'XXx--xXX', 'X-xxxx-X', '.X-XX-X.', '..XXXX..'
  ],
  beam: [
    '...XX...', '..XXX.CC', '.XXXX...', '.XXXX.CC',
    '.XXXX.CC', '.XXXX...', '..XXX.CC', '...XX...'
  ],
  left: [
    '...X....', '..XX....', '.XXXXXXX', 'XXXXXXXX',
    'XXXXXXXX', '.XXXXXXX', '..XX....', '...X....'
  ],
  heart: [
    '.XX..XX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX',
    '.XXXXXX.', '..XXXX..', '...XX...', '........'
  ],
  stop: [
    '..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'XWWWWWWX',
    'XWWWWWWX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..'
  ],
  car: [
    '..XXXX..', '.XXXXXX.', '.X....X.', '.XXXXXX.',
    '.XXXXXX.', '.X....X.', '.XXXXXX.', '.XXXXXX.'
  ],
  sun: [
    '...XX...', '.X....X.', '..XXXX..', 'X.XXXX.X',
    'X.XXXX.X', '..XXXX..', '.X....X.', '...XX...'
  ],
  cloud: [
    '...XXX..', '..XXXXX.', '.XXXXXXX', 'XXXXXXXX',
    'XXXXXXXX', '........', '........', '........'
  ]
} as const satisfies Record<string, Rows>

export type IconName = keyof typeof ICON_ART

const LETTERS: Readonly<Record<string, Rows>> = {
  S: ['XXX', 'X..', 'XXX', '..X', 'XXX'],
  C: ['XXX', 'X..', 'X..', 'X..', 'XXX'],
  F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
  1: ['.X.', 'XX.', '.X.', '.X.', 'XXX']
}
const LETTER_WIDTH = 4
const LETTER_TOP = 1

export function letteredRows(text: string, field = '.', ink = 'X'): string[] {
  const left = text.length === 1 ? 2 : 0
  return drawnRows(8, 8, (x, y) => {
    const at = x - left
    const letter = LETTERS[text[Math.floor(at / LETTER_WIDTH)] ?? '']
    const bit = at < 0 ? undefined : letter?.[y - LETTER_TOP]?.[at % LETTER_WIDTH]
    return bit === 'X' ? ink : field
  })
}

export function relettered(rows: Rows, inks: Readonly<Record<string, string>>): string[] {
  return rows.map((row) => [...row].map((letter) => inks[letter] ?? letter).join(''))
}

export function mirroredRows(rows: Rows): string[] {
  return rows.map((row) => [...row].reverse().join(''))
}
