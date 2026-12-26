import type { FlagId } from './flag-signs'

export type FlagLook =
  | 'classic'
  | 'steady'
  | 'wave'
  | 'pole'
  | 'double'
  | 'pulse'
  | 'halves'
  | 'curtain'
  | 'rings'
  | 'arrows'
  | 'stripes'
  | 'frame'
  | 'beacon'
export type SetLook = FlagLook | 'stripe' | 'sign'
export type SetFlag = Exclude<FlagId, 'bluestripe'>
export type LampKind = 'panel' | 'strip'

export const STRIP_LOOKS: readonly FlagLook[] = [
  'classic', 'steady', 'wave', 'double', 'pulse', 'halves',
  'curtain', 'rings', 'arrows', 'stripes', 'frame', 'beacon'
]
export const PANEL_LOOKS: readonly FlagLook[] = [
  'classic', 'steady', 'wave', 'pole', 'double', 'pulse', 'halves',
  'curtain', 'rings', 'arrows', 'stripes', 'frame', 'beacon'
]

export const SET_FLAGS: readonly SetFlag[] = [
  'green', 'yellow', 'dyellow', 'sectors', 'blue', 'white', 'red',
  'chequer', 'blackwhite', 'meatball', 'black', 'debris', 'safetycar', 'lastlap',
  'fullcourse', 'onetogreen', 'furled', 'disqualified'
]

const RARE_FLAGS: readonly SetFlag[] = ['onetogreen', 'furled', 'disqualified']
export const COMMON_FLAGS: readonly SetFlag[] = SET_FLAGS.filter(
  (flag) => !RARE_FLAGS.includes(flag)
)

export const FLAG_STACK: readonly SetFlag[] = [
  'green', 'white', 'blue', 'yellow', 'dyellow', 'debris', 'sectors',
  'lastlap', 'blackwhite', 'furled', 'meatball', 'black', 'disqualified',
  'fullcourse', 'safetycar', 'onetogreen', 'chequer', 'red'
]

export function looksFor(kind: LampKind): readonly FlagLook[] {
  return kind === 'panel' ? PANEL_LOOKS : STRIP_LOOKS
}

function withoutHalves(looks: readonly FlagLook[]): FlagLook[] {
  return looks.filter((look) => look !== 'halves')
}

type LookTable = Readonly<Record<SetFlag, readonly SetLook[]>>

const SIGN_LOOKS: readonly SetLook[] = ['classic', 'steady', 'double', 'pulse']
const BOARD_LOOKS: readonly SetLook[] = [...SIGN_LOOKS, 'halves', 'curtain', 'stripes']

const LOOKS_OF_FLAG: Readonly<Record<LampKind, LookTable>> = {
  panel: {
    green: PANEL_LOOKS,
    white: PANEL_LOOKS,
    yellow: withoutHalves(PANEL_LOOKS),
    blue: [...PANEL_LOOKS, 'stripe'],
    red: [...PANEL_LOOKS, 'sign'],
    dyellow: SIGN_LOOKS,
    sectors: ['steady', 'classic', 'pulse'],
    chequer: ['classic', 'steady', 'wave', 'double', 'pulse', 'halves', 'curtain'],
    blackwhite: [...SIGN_LOOKS, 'halves'],
    meatball: [...SIGN_LOOKS, 'curtain', 'rings'],
    black: [...SIGN_LOOKS, 'frame'],
    debris: ['steady', 'double', 'halves', 'stripes'],
    safetycar: BOARD_LOOKS,
    lastlap: [...SIGN_LOOKS, 'curtain'],
    fullcourse: BOARD_LOOKS,
    onetogreen: SIGN_LOOKS,
    furled: SIGN_LOOKS,
    disqualified: SIGN_LOOKS
  },
  strip: {
    green: STRIP_LOOKS,
    white: STRIP_LOOKS,
    yellow: withoutHalves(STRIP_LOOKS),
    blue: [...STRIP_LOOKS, 'stripe'],
    red: STRIP_LOOKS,
    dyellow: ['classic', 'steady', 'pulse'],
    sectors: ['steady', 'classic', 'pulse'],
    chequer: ['classic', 'steady', 'wave', 'double'],
    blackwhite: ['classic', 'steady', 'double', 'halves'],
    meatball: SIGN_LOOKS,
    black: ['classic', 'steady', 'double'],
    debris: ['steady', 'double', 'stripes'],
    safetycar: SIGN_LOOKS,
    lastlap: ['classic', 'steady', 'wave', 'double', 'pulse'],
    fullcourse: SIGN_LOOKS,
    onetogreen: SIGN_LOOKS,
    furled: SIGN_LOOKS,
    disqualified: SIGN_LOOKS
  }
}

export function looksOf(kind: LampKind, flag: SetFlag): readonly SetLook[] {
  return LOOKS_OF_FLAG[kind][flag]
}

export function lookOf(kind: LampKind, flag: SetFlag, wanted: SetLook = 'classic'): SetLook {
  const looks = looksOf(kind, flag)
  return looks.includes(wanted) ? wanted : (looks[0] ?? 'steady')
}
