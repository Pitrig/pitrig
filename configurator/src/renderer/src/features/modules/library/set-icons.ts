import type { LedEffect, LedSpriteConfiguration } from '@shared/configuration-schema'
import type { Scheme } from './color-schemes'
import { FLAG_INKS, letteredBoard, SECOND_SIGNS, SIGNS } from './flag-signs'
import { ICON_ART, relettered } from './icon-art'
import { fade } from './layer-parts'
import { BASIC_PANEL, type LayerParts, type PanelSize } from './library-types'
import type { Rows } from './picture-parts'
import { onSheets } from './picture-sheets'
import { isDoubled } from './place/panel-place'

const BOX_ART: Rows = [
  '...WW...', '...WW...', '.WWWWWW.', '..WWWW..',
  'W..WW..W', 'W......W', 'W......W', 'WWWWWWWW'
]

function exchanged(rows: Rows, one: string, two: string): string[] {
  return relettered(rows, { [one]: two, [two]: one })
}

const SET_ICONS = {
  pit: relettered(ICON_ART.pit, { X: 'I', W: 'T' }),
  fuel: relettered(ICON_ART.fuel, { X: 'T', '-': 'H', '.': 'H' }),
  box: relettered(BOX_ART, { W: 'T', '.': 'N' }),
  heat: relettered(ICON_ART.heat, { X: 'R', W: 'T', '.': 'K' }),
  penalty: relettered(ICON_ART.warn, { X: 'O', W: 'T', '.': 'K' }),
  wrench: relettered(ICON_ART.wrench, { X: 'T', '.': 'K' }),
  dyellow: SIGNS.dyellow,
  bluestripe: SIGNS.bluestripe,
  chequer: SIGNS.chequer,
  chequerB: exchanged(SIGNS.chequer, 'W', 'K'),
  blackwhite: SIGNS.blackwhite,
  blackwhiteB: exchanged(SIGNS.blackwhite, 'W', 'K'),
  meatball: SIGNS.meatball,
  black: SIGNS.black,
  debris: SIGNS.debris,
  debrisB: exchanged(SIGNS.debris, 'R', 'Y'),
  safetycar: SIGNS.safetycar,
  safetycarB: SECOND_SIGNS.safetycar,
  lastlap: SIGNS.lastlap,
  fullcourse: SIGNS.fullcourse,
  fullcourseB: SECOND_SIGNS.fullcourse,
  onetogreen: SIGNS.onetogreen,
  onetogreenB: SECOND_SIGNS.onetogreen,
  furled: SIGNS.furled,
  disqualified: SIGNS.disqualified,
  bolt: relettered(ICON_ART.bolt, { X: 'P' }),
  boltDim: relettered(ICON_ART.bolt, { X: 'p' }),
  stop: relettered(ICON_ART.stop, { X: 'R', '.': 'K' }),
  safetycarA: letteredBoard('safetycar', 'YYYYKKKK'),
  fullcourseA: letteredBoard('fullcourse', 'YYYYKKKK'),
  roof: letteredBoard('safetycar', 'KKKKYYYY').map((row, y) => (y > 5 ? row : '........'))
} as const satisfies Record<string, Rows>

export type SetIcon = keyof typeof SET_ICONS

const ICON_MARK = 'icon:'

export function iconLayer(id: string, icon: SetIcon, ...more: LedEffect[]): LedEffect {
  const layer: LedEffect = { type: 'sprite', id, sprite: `${ICON_MARK}${icon}` }
  return Object.assign(layer, ...more)
}

function iconOf(effect: LedEffect): SetIcon | undefined {
  return effect.sprite?.startsWith(ICON_MARK)
    ? (effect.sprite.slice(ICON_MARK.length) as SetIcon)
    : undefined
}

export function drawnIcons(scheme: Scheme, panel: PanelSize): readonly LedSpriteConfiguration[] {
  const effects = (Object.keys(SET_ICONS) as SetIcon[]).map((icon) => iconLayer(icon, icon))
  return withDrawnIcons({ effects }, scheme, panel).sprites ?? []
}

export function twice(rows: Rows): string[] {
  return rows.flatMap((row) => {
    const wide = [...row].map((letter) => letter.repeat(2)).join('')
    return [wide, wide]
  })
}

export function withDrawnIcons(
  { effects, sprites = [] }: LayerParts,
  scheme: Scheme,
  panel: PanelSize = BASIC_PANEL
): LayerParts {
  const large = isDoubled(panel)
  const side = BASIC_PANEL.width * (large ? 2 : 1)
  const drawn = onSheets(effects, {
    name: 'icons',
    size: { width: side, height: side },
    inks: {
      ...FLAG_INKS,
      T: scheme.ink,
      I: scheme.info,
      H: fade(scheme.hot, 0.5),
      N: fade(scheme.near, 0.6),
      P: scheme.near,
      p: fade(scheme.near, 0.3)
    },
    drawingOf: iconOf,
    draw: (icon) => (large ? twice(SET_ICONS[icon]) : SET_ICONS[icon])
  })
  return { effects: drawn.effects, sprites: [...sprites, ...drawn.sprites] }
}
