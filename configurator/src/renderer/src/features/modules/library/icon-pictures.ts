import type { LedSpriteConfiguration, RgbColor } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { FIXED_COLORS, FLAG_COLORS, type Scheme } from './color-schemes'
import { FLAG_INKS, SIGNS, type SignFlag } from './flag-signs'
import { flagName } from './flag-texts'
import { ICON_ART, mirroredRows, type IconName } from './icon-art'
import type { PanelSize } from './library-types'
import { shades } from './panel/panel-parts'
import { picture, type Rows } from './picture-parts'
import { isDoubled } from './place/panel-place'
import { twice } from './set-icons'

type Sign = IconName | 'right'

export interface IconPicture {
  id: string
  name: string
  draw: (scheme: Scheme, panel: PanelSize) => LedSpriteConfiguration
}

const COLORS: Readonly<Record<Sign, keyof Scheme | RgbColor>> = {
  abs: 'hot',
  tc: 'grip',
  pit: 'info',
  fuel: 'hot',
  bolt: 'near',
  wrench: 'ink',
  heat: 'stop',
  cross: 'stop',
  up: 'go',
  warn: 'hot',
  cup: FIXED_COLORS.gold,
  tyre: 'ink',
  beam: 'go',
  left: 'warn',
  right: 'warn',
  heart: 'near',
  stop: FLAG_COLORS.red,
  car: 'best',
  sun: 'warn',
  cloud: 'ink'
}

function isColor(color: keyof Scheme | RgbColor): color is RgbColor {
  return color.startsWith('#')
}

function sized(rows: Rows, panel: PanelSize): Rows {
  return isDoubled(panel) ? twice(rows) : rows
}

function rowsOf(sign: Sign): Rows {
  return sign === 'right' ? mirroredRows(ICON_ART.left) : ICON_ART[sign]
}

export const SIGN_PICTURES: readonly IconPicture[] = (Object.keys(COLORS) as Sign[]).map((id) => ({
  id,
  name: t(`modules.library.icons.names.${id}`),
  draw: (scheme, panel) => {
    const main = COLORS[id]
    const color = isColor(main) ? main : scheme[main]
    return picture(id, [sized(rowsOf(id), panel)], { ...shades(color), W: scheme.ink, C: color })
  }
}))

export const FLAG_PICTURES: readonly IconPicture[] = (Object.keys(SIGNS) as SignFlag[]).map(
  (id) => ({
    id,
    name: flagName(id),
    draw: (_scheme, panel) => picture(id, [sized(SIGNS[id], panel)], FLAG_INKS)
  })
)
