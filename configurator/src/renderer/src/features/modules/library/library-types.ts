import type { LedEffect, LedSpriteConfiguration } from '@shared/configuration-schema'
import type { Scheme } from './color-schemes'

export interface LayerParts {
  effects: LedEffect[]
  sprites?: LedSpriteConfiguration[]
}

export interface PanelSize {
  width: number
  height: number
}

export type DemoValues = Readonly<Record<string, number>>
export type Demo = (seconds: number) => DemoValues

export type PanelBuild = (scheme: Scheme, panel: PanelSize) => LayerParts
export type StripBuild = (scheme: Scheme, lamps: number, flow?: LampFlow) => LayerParts

export type LampFlow = 'in' | 'out' | 'one'

export const BASIC_PANEL: PanelSize = { width: 8, height: 8 }
