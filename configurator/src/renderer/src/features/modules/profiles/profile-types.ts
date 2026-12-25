import type {
  LedEffect,
  LedFont,
  LedPart,
  LedSpriteConfiguration
} from '@shared/configuration-schema'

type LampSet = readonly LedPart[] | undefined

export interface MatrixSize {
  width: number
  height: number
}

export interface ProfileParts {
  effects: LedEffect[]
  sprites?: LedSpriteConfiguration[]
}

export interface LedProfile {
  id: string
  label: string
  description: string
  smallestPanel?: MatrixSize
  build: (zone: LampSet, lamps: number, matrix?: MatrixSize) => ProfileParts
}

export function offeredOn(profile: LedProfile, panel: MatrixSize | undefined): boolean {
  const smallest = profile.smallestPanel
  if (smallest === undefined) return true
  return panel !== undefined && panel.width >= smallest.width && panel.height >= smallest.height
}

export function largestFace(matrix: MatrixSize | undefined): LedFont {
  if (matrix !== undefined && matrix.height >= 8 && matrix.width >= 6) return 'bold_6x8'
  return 'bold_4x6'
}

export const COVER_BELOW: Partial<LedEffect> = { background_color: '#000000' }

export function area(zone: LampSet): Partial<LedEffect> {
  if (!zone || zone.length === 0) return {}
  return {
    parts: zone.map((part) => ({ ...part })),
    ...(zone.length > 1 ? { layout: 'each' as const } : {})
  }
}

export function whenTrue(binding: string): Partial<LedEffect> {
  return {
    gate: 'conditions',
    condition_source: { binding },
    conditions: [{ op: 'equal', value: 1 }]
  }
}

export function whenAtOrAbove(binding: string, value: number): Partial<LedEffect> {
  return {
    gate: 'conditions',
    condition_source: { binding },
    conditions: [{ op: 'at_or_above', value }]
  }
}
