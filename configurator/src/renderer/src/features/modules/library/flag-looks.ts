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
  'chequer', 'blackwhite', 'meatball', 'black', 'debris', 'safetycar', 'lastlap'
]

export const FLAG_STACK: readonly SetFlag[] = [
  'green', 'white', 'blue', 'yellow', 'dyellow', 'debris', 'sectors',
  'lastlap', 'blackwhite', 'meatball', 'black', 'safetycar', 'chequer', 'red'
]

export function looksFor(kind: LampKind): readonly FlagLook[] {
  return kind === 'panel' ? PANEL_LOOKS : STRIP_LOOKS
}

function withoutHalves(looks: readonly FlagLook[]): FlagLook[] {
  return looks.filter((look) => look !== 'halves')
}

type LookTable = Readonly<Record<SetFlag, readonly SetLook[]>>

const LOOKS_OF_FLAG: Readonly<Record<LampKind, LookTable>> = {
  panel: {
    green: PANEL_LOOKS,
    white: PANEL_LOOKS,
    yellow: withoutHalves(PANEL_LOOKS),
    blue: [...PANEL_LOOKS, 'stripe'],
    red: [...PANEL_LOOKS, 'sign'],
    dyellow: ['classic', 'steady', 'double', 'pulse'],
    sectors: ['steady', 'classic', 'pulse'],
    chequer: ['classic', 'steady', 'wave', 'double', 'pulse', 'halves', 'curtain'],
    blackwhite: ['classic', 'steady', 'double', 'pulse', 'halves'],
    meatball: ['classic', 'steady', 'double', 'pulse', 'curtain', 'rings'],
    black: ['classic', 'steady', 'double', 'pulse', 'frame'],
    debris: ['steady', 'double', 'halves', 'stripes'],
    safetycar: ['classic', 'steady', 'double', 'pulse', 'halves', 'curtain', 'stripes'],
    lastlap: ['classic', 'steady', 'double', 'pulse', 'curtain']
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
    meatball: ['classic', 'steady', 'double', 'pulse'],
    black: ['classic', 'steady', 'double'],
    debris: ['steady', 'double', 'stripes'],
    safetycar: ['classic', 'steady', 'double', 'pulse'],
    lastlap: ['classic', 'steady', 'wave', 'double', 'pulse']
  }
}

export function looksOf(kind: LampKind, flag: SetFlag): readonly SetLook[] {
  return LOOKS_OF_FLAG[kind][flag]
}

export function lookOf(kind: LampKind, flag: SetFlag, wanted: SetLook = 'classic'): SetLook {
  const looks = looksOf(kind, flag)
  return looks.includes(wanted) ? wanted : (looks[0] ?? 'steady')
}
