import type { HardwareDeviceConfiguration, LedEffect, LedPart, RgbColor } from '@shared/configuration-schema'
import { coversWhole } from '@shared/led-parts'
import { isMatrix, lampsOf, writeMask } from '@shared/led-render'
import { drawnOf } from '../modules-document'
import { panelPixelOf } from '../layers/layer-lamps'

export type WiringTestKind = 'wiring' | 'all'

export const ALL_LAMPS_COLORS: readonly RgbColor[] = ['#FF0000', '#00FF00', '#0000FF', '#808080']
export const ALL_LAMPS_STEP_MS = 1000

const DIM: RgbColor = '#505050'
const FIRST: RgbColor = '#FF0000'
const ROW: RgbColor = '#00C853'
const LAST: RgbColor = '#2979FF'

function lampRange(first: number, last: number): number[] {
  return last < first ? [] : Array.from({ length: last - first + 1 }, (_, offset) => first + offset)
}

function panelLayer(
  device: HardwareDeviceConfiguration,
  id: string,
  color: RgbColor,
  lamps: readonly number[]
): LedEffect[] {
  const size = drawnOf(device)
  const chosen: boolean[] = new Array(size.width * size.height).fill(false)
  for (const lamp of lamps) {
    const pixel = panelPixelOf(device, lamp)
    if (pixel !== undefined) chosen[pixel] = true
  }
  if (!chosen.some(Boolean)) return []
  const mask = chosen.every(Boolean) ? {} : { panel_mask: writeMask(chosen) }
  return [{ type: 'solid', id, color, ...mask }]
}

function stripLayer(
  device: HardwareDeviceConfiguration,
  id: string,
  color: RgbColor,
  lamp: number
): LedEffect[] {
  const parts: LedPart[] = [{ from: lamp, count: 1 }]
  const area = coversWhole(parts, lampsOf(device)) ? {} : { parts }
  return [{ type: 'solid', id, color, ...area }]
}

function wiringLayers(device: HardwareDeviceConfiguration): LedEffect[] {
  const lamps = lampsOf(device)
  const base: LedEffect = { type: 'solid', id: 'Wiring test', color: DIM }
  if (!isMatrix(device)) {
    const last = lamps > 1 ? stripLayer(device, 'Last lamp', LAST, lamps - 1) : []
    return [base, ...last, ...stripLayer(device, 'First lamp', FIRST, 0)]
  }
  const row = panelLayer(device, 'First row', ROW, lampRange(1, Math.min(device.width ?? 8, lamps) - 1))
  return [base, ...row, ...panelLayer(device, 'First lamp', FIRST, [0])]
}

export function wiringTestLayers(
  device: HardwareDeviceConfiguration,
  test: WiringTestKind,
  step: number
): LedEffect[] {
  if (test === 'wiring') return wiringLayers(device)
  const color = ALL_LAMPS_COLORS[step % ALL_LAMPS_COLORS.length] ?? FIRST
  return [{ type: 'solid', id: 'Test all lamps', color }]
}
