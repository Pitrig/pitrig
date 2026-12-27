import type { HardwareDeviceConfiguration, LedEffect, LedPart, RgbColor } from './configuration-schema'
import { mixed } from './led-blend'
import { FULL_LEVEL } from './led-fade'
import {
  areaOf,
  deviceShape,
  matrixLamp,
  maskHolds,
  type LampArea,
  type MatrixShape
} from './led-render'

export interface Surface {
  frame: RgbColor[]
  shape: MatrixShape
  area: LampArea
  parts: readonly LedPart[]
  count: number
  inverted: boolean
  mirrored: boolean
}

export function surfaceSize(surface: Surface): number {
  return surface.mirrored ? Math.ceil(surface.count / 2) : surface.count
}

function lampAt(surface: Surface, offset: number): number {
  if (surface.parts.length > 0) {
    let remaining = offset
    for (const part of surface.parts) {
      const count = part.count ?? 1
      if (remaining < count) {
        return (part.from ?? 0) + (part.reversed ? count - 1 - remaining : remaining)
      }
      remaining -= count
    }
    return -1
  }
  const column = offset % surface.area.width
  const row = Math.floor(offset / surface.area.width)
  if (!maskHolds(surface.area, column, row)) return -1
  return matrixLamp(surface.shape, surface.area.x + column, surface.area.y + row)
}

function put(surface: Surface, offset: number, color: RgbColor, level: number): void {
  const lamp = lampAt(surface, offset)
  const beneath = surface.frame[lamp]
  if (beneath === undefined) return
  surface.frame[lamp] = level === FULL_LEVEL ? color : mixed(beneath, color, level)
}

export function place(
  surface: Surface,
  index: number,
  color: RgbColor,
  level: number = FULL_LEVEL
): void {
  const { count, inverted, mirrored } = surface
  const size = surfaceSize(surface)
  if (index >= size) return
  if (!mirrored) {
    put(surface, inverted ? count - 1 - index : index, color, level)
    return
  }
  const near = inverted ? index : size - 1 - index
  const far = inverted ? count - 1 - index : count - size + index
  put(surface, near, color, level)
  if (far !== near) put(surface, far, color, level)
}

function lampsIn(parts: readonly LedPart[]): number {
  return parts.reduce((total, part) => total + (part.count ?? 1), 0)
}

export function surfacesOf(
  device: HardwareDeviceConfiguration,
  effect: LedEffect,
  frame: RgbColor[]
): Surface[] {
  const area = areaOf(device, effect)
  if (!area) return []
  const base = {
    frame,
    shape: deviceShape(device),
    area,
    inverted: effect.inverted ?? false,
    mirrored: effect.mirrored ?? false
  }
  const parts = device.type === 'rgb_strip' ? (effect.parts ?? []) : []
  if (parts.length === 0) return [{ ...base, parts: [], count: area.width * area.height }]
  if ((effect.layout ?? 'joined') === 'each') {
    return parts.map((part) => ({ ...base, parts: [part], count: part.count ?? 1 }))
  }
  return [{ ...base, parts, count: lampsIn(parts) }]
}

export function fillLayer(
  frame: RgbColor[],
  device: HardwareDeviceConfiguration,
  effect: LedEffect,
  color: RgbColor
): void {
  const area = areaOf(device, effect)
  if (!area) return
  if (effect.background_everywhere) {
    frame.fill(color)
    return
  }
  const parts = device.type === 'rgb_strip' ? (effect.parts ?? []) : []
  if (parts.length > 0) {
    for (const part of parts) {
      for (let lamp = 0; lamp < (part.count ?? 1); ++lamp) {
        const at = (part.from ?? 0) + lamp
        if (at < frame.length) frame[at] = color
      }
    }
    return
  }
  const shape = deviceShape(device)
  for (let row = 0; row < area.height; ++row) {
    for (let column = 0; column < area.width; ++column) {
      if (!maskHolds(area, column, row)) continue
      const lamp = matrixLamp(shape, area.x + column, area.y + row)
      if (lamp >= 0 && lamp < frame.length) frame[lamp] = color
    }
  }
}
