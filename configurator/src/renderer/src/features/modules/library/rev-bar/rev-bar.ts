export type BarArea = 'arc' | 'frame' | 'sides' | 'ends' | 'top' | 'all'
export type BarOrder = 'ring' | 'rows' | 'columns' | 'centre' | 'arrow' | 'snake' | 'spiral'
export type BarWay = 'along' | 'back' | 'out' | 'in'
export type BarSize = '1' | '2' | '4' | 'line' | 'third' | 'all'
export type BarFill = 'bar' | 'track' | 'dot' | 'tail' | 'drain' | 'beat'
export type BarPaint = 'zones' | 'together' | 'blend'
export type BarFlash = 'bar' | 'swap' | 'all' | 'none'

export interface RevBar {
  area: BarArea
  order: BarOrder | 'own'
  way: BarWay
  mirror: boolean
  size: BarSize
  gear: boolean
  fill: BarFill
  paint: BarPaint
  warn: number
  stop: number
  flash: BarFlash
  begin: number
  own: readonly (readonly number[])[]
}

export const FIRST_BAR: RevBar = {
  area: 'arc',
  order: 'ring',
  way: 'along',
  mirror: true,
  size: '1',
  gear: true,
  fill: 'bar',
  paint: 'zones',
  warn: 50,
  stop: 80,
  flash: 'bar',
  begin: 0,
  own: []
}

export const BAR_AREAS: readonly BarArea[] = ['arc', 'frame', 'sides', 'ends', 'top', 'all']
export const BAR_ORDERS: readonly BarOrder[] = [
  'ring', 'rows', 'columns', 'centre', 'arrow', 'snake', 'spiral'
]
export const BAR_FILLS: readonly BarFill[] = ['bar', 'track', 'dot', 'tail', 'drain', 'beat']
export const BAR_PAINTS: readonly BarPaint[] = ['zones', 'together', 'blend']
export const BAR_FLASHES: readonly BarFlash[] = ['bar', 'swap', 'all', 'none']

export type BarPresetId =
  | 'arc'
  | 'arcdown'
  | 'frame'
  | 'pillars'
  | 'ends'
  | 'rows'
  | 'middle'
  | 'curtain'
  | 'squares'
  | 'arrow'
  | 'comets'
  | 'whole'
  | 'blocks'
  | 'light'
  | 'field'
  | 'beat'
  | 'swap'

export interface BarPreset {
  id: BarPresetId
  together: boolean
  bar: RevBar
}

function growing(id: BarPresetId, more: Partial<RevBar>): BarPreset {
  return { id, together: false, bar: { ...FIRST_BAR, ...more } }
}

function together(id: BarPresetId, more: Partial<RevBar>): BarPreset {
  return { id, together: true, bar: { ...FIRST_BAR, ...more } }
}

export const BAR_PRESETS: readonly BarPreset[] = [
  growing('arc', {}),
  growing('arcdown', { way: 'back' }),
  growing('frame', { area: 'frame' }),
  growing('pillars', { area: 'sides', order: 'rows' }),
  growing('ends', { area: 'ends', order: 'columns' }),
  growing('rows', { area: 'all', order: 'rows', size: 'line' }),
  growing('middle', { area: 'all', order: 'rows', way: 'out', size: 'line' }),
  growing('curtain', { area: 'all', order: 'columns', size: 'line' }),
  growing('squares', { area: 'all', order: 'centre', gear: false }),
  growing('arrow', { area: 'all', order: 'arrow', size: 'line', gear: false }),
  growing('comets', { fill: 'tail' }),
  together('whole', { size: 'all', paint: 'together', begin: 25 }),
  together('blocks', { size: 'third', begin: 15 }),
  together('light', {
    area: 'all',
    order: 'rows',
    size: 'third',
    fill: 'dot',
    begin: 15,
    gear: false
  }),
  together('field', { area: 'all', size: 'all', paint: 'together', begin: 25 }),
  together('beat', { fill: 'beat', paint: 'together', begin: 25 }),
  together('swap', { size: 'third', begin: 15, flash: 'swap' })
]

const COMPARED = Object.keys(FIRST_BAR).filter((key) => key !== 'own') as (keyof RevBar)[]

export function sameBar(one: RevBar, two: RevBar): boolean {
  return one.order !== 'own' && COMPARED.every((key) => one[key] === two[key])
}
