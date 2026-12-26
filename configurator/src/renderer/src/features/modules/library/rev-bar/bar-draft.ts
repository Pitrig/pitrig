import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import type { PanelSize } from '../library-types'
import type { LampSteps } from './own-order'
import type { RevBar } from './rev-bar'
import { barLayersOf } from './saved-bar'

export interface BarPlace {
  origin: symbol
  output: number
  device: HardwareDeviceConfiguration
  size: PanelSize
}

export interface KeptBar {
  bar: RevBar
  past: readonly LampSteps[]
}

export interface BarDraft extends KeptBar {
  origin: symbol
  output: number
  stamp: string
}

function shapeOnly(key: string, value: unknown): unknown {
  return key === 'group' || key.endsWith('color') ? undefined : value
}

function stampOf({ device, size: { width, height } }: BarPlace): string {
  const { id, pin, effects = [] } = device
  const saved = barLayersOf(device).map((at) => effects[at])
  return JSON.stringify([id, pin, width, height, saved], shapeOnly)
}

export function barDraft(place: BarPlace, { bar, past }: KeptBar): BarDraft {
  const { origin, output } = place
  return { origin, output, stamp: stampOf(place), bar, past }
}

export function draftedBar(draft: BarDraft | null, place: BarPlace): KeptBar | undefined {
  if (draft?.origin !== place.origin || draft.output !== place.output) return undefined
  return draft.stamp === stampOf(place) ? draft : undefined
}
