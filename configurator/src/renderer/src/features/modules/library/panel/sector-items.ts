import { ANY_SECTOR_YELLOW, SECTOR_YELLOWS } from '../../combined-fields'
import { FLAG_COLORS, type Scheme } from '../color-schemes'
import { sectorYellowsAt } from '../demo-values'
import { sectorColumns } from '../flag-panel-art'
import { COVER, layers, solid, whenOn } from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import type { LayerParts, PanelSize } from '../library-types'
import { maskOf, picture } from '../picture-parts'
import { largestFace } from './panel-parts'

const BLINK_MS = 500
const LOWEST_BLOCK = 2
const BANNER = 'sector-flag'
const NOTHING: LayerParts = { effects: [] }
const SECTORS = { anySize: true, flag: 'sectors', looks: ['classic'] } as const
const { yellow } = FLAG_COLORS

export function sectorFlag(_scheme: Scheme, panel: PanelSize): LayerParts {
  const { width, height } = panel
  if (width < SECTOR_YELLOWS.length || height < LOWEST_BLOCK * 2) return NOTHING
  const cloth = height - Math.max(LOWEST_BLOCK, Math.round(height / 4)) - 1
  const holds = sectorColumns(panel)
  const rows = Array.from({ length: height }, (_, y) => (y < cloth ? 'X' : '.').repeat(width))
  return {
    effects: [
      {
        type: 'sprite',
        id: 'Any sector',
        sprite: BANNER,
        blink_ms: BLINK_MS,
        ...COVER,
        ...whenOn(ANY_SECTOR_YELLOW)
      },
      ...SECTOR_YELLOWS.map((binding, sector) =>
        solid(
          `Sector ${sector + 1}`,
          yellow,
          maskOf(width, height, (x, y) => y > cloth && holds(sector, x)),
          whenOn(binding)
        )
      )
    ],
    sprites: [picture(BANNER, [rows], { X: yellow })]
  }
}

function sectorNumber(_scheme: Scheme, panel: PanelSize): LayerParts {
  const font = largestFace(panel)
  if (!font) return NOTHING
  return layers(
    ...SECTOR_YELLOWS.map((binding, sector) => ({
      type: 'text' as const,
      id: `Sector ${sector + 1}`,
      font,
      text: String(sector + 1),
      color: yellow,
      ...COVER,
      ...whenOn(binding)
    }))
  )
}

export const SECTOR_ITEMS: readonly PanelItem[] = [
  panelItem('sectorFlag', 'flags', sectorFlag, sectorYellowsAt, SECTORS),
  panelItem('sectorNumber', 'flags', sectorNumber, sectorYellowsAt, SECTORS)
]
