import type { LedEffect, RgbColor } from '@shared/configuration-schema'
import { writeMask } from '@shared/led-render'
import { ANY_SECTOR_YELLOW, SECTOR_YELLOWS } from '../sector-yellows'
import { bannerSprite } from '../sprites/matrix-art'
import {
  COVER_BELOW,
  largestFace,
  whenTrue,
  type LedProfile,
  type MatrixSize
} from './profile-types'
import { t } from '@shared/ui-text'

const YELLOW: RgbColor = '#FFD600'
const FAINT_YELLOW: RgbColor = '#403A00'
const BLINK_MS = 500
const GAPPED_WIDTH = 5
const LOWEST_BLOCK = 2

const BARS_PANEL: MatrixSize = { width: 3, height: 2 }
const BANNER_PANEL: MatrixSize = { width: 3, height: 4 }
const NUMBER_PANEL: MatrixSize = { width: 4, height: 6 }

function explained(description: string): string {
  return `${description} ${t('modules.sectorFlags.gamesAndOrder')}`
}

function anySector(layer: LedEffect): LedEffect {
  return {
    id: 'Any sector',
    ...COVER_BELOW,
    ...layer,
    ...whenTrue(ANY_SECTOR_YELLOW)
  }
}

function eachSector(layer: (sector: number) => LedEffect): LedEffect[] {
  return SECTOR_YELLOWS.map((binding, index) => ({
    id: `Sector ${index + 1}`,
    color: YELLOW,
    ...layer(index + 1),
    ...whenTrue(binding)
  }))
}

function bars({ width, height }: MatrixSize, top = 0): LedEffect[] {
  const gap = width >= GAPPED_WIDTH ? 1 : 0
  const start = (sector: number): number =>
    Math.round(((sector - 1) * (width + gap)) / SECTOR_YELLOWS.length)
  return eachSector((sector) => ({
    type: 'solid',
    panel_mask: writeMask(
      Array.from({ length: width * height }, (_, pixel) => {
        const column = pixel % width
        return pixel >= top * width && column >= start(sector) && column < start(sector + 1) - gap
      })
    )
  }))
}

function bannerRows(height: number): number {
  return height - Math.max(LOWEST_BLOCK, Math.round(height / 4)) - 1
}

export const SECTOR_FLAG_PROFILES: readonly LedProfile[] = [
  {
    id: 'sector_yellow_bars',
    label: t('modules.sectorFlags.bars'),
    description: explained(t('modules.sectorFlags.barsDescription')),
    smallestPanel: BARS_PANEL,
    build: (_zone, _lamps, matrix = BARS_PANEL) => ({
      effects: [anySector({ type: 'solid', color: FAINT_YELLOW }), ...bars(matrix)]
    })
  },
  {
    id: 'sector_yellow_blinking',
    label: t('modules.sectorFlags.blinking'),
    description: explained(t('modules.sectorFlags.blinkingDescription')),
    smallestPanel: BARS_PANEL,
    build: (_zone, _lamps, matrix = BARS_PANEL) => ({
      effects: [anySector({ type: 'solid', color: YELLOW, blink_ms: BLINK_MS }), ...bars(matrix)]
    })
  },
  {
    id: 'sector_yellow_banner',
    label: t('modules.sectorFlags.banner'),
    description: explained(t('modules.sectorFlags.bannerDescription')),
    smallestPanel: BANNER_PANEL,
    build: (_zone, _lamps, matrix = BANNER_PANEL) => {
      const { width, height } = matrix
      const rows = bannerRows(height)
      const banner = bannerSprite(`sector_banner_${width}x${height}`, width, height, rows, YELLOW)
      return {
        effects: [
          anySector({ type: 'sprite', sprite: banner.id, blink_ms: BLINK_MS }),
          ...bars(matrix, rows + 1)
        ],
        sprites: [banner]
      }
    }
  },
  {
    id: 'sector_yellow_number',
    label: t('modules.sectorFlags.number'),
    description: explained(t('modules.sectorFlags.numberDescription')),
    smallestPanel: NUMBER_PANEL,
    build: (_zone, _lamps, matrix) => ({
      effects: eachSector((sector) => ({
        type: 'text',
        font: largestFace(matrix),
        text: String(sector),
        ...COVER_BELOW
      }))
    })
  }
]
