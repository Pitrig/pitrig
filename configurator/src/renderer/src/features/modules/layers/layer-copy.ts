import {
  MAXIMUM_LED_EFFECTS,
  type HardwareDeviceConfiguration,
  type LedEffect
} from '@shared/configuration-schema'
import { lampsOf } from '@shared/led-render'
import { useDeviceStore } from '@/features/device/device-store'
import { addProfile, devicesOf, drawnOf, profileFits } from '../modules-document'

export interface CopyResult {
  copied: number
  skipped: number
  cut: boolean
  lamps: number
}

function fitted(
  effect: LedEffect,
  source: HardwareDeviceConfiguration,
  target: HardwareDeviceConfiguration
): { effect: LedEffect; cut: boolean } | undefined {
  const copy = structuredClone(effect)
  const lamps = lampsOf(target)
  let cut = false
  if (copy.parts && copy.parts.length > 0) {
    const kept = copy.parts.flatMap((part) => {
      const from = part.from ?? 0
      if (from >= lamps) return []
      const count = part.count ?? 1
      if (from + count > lamps) return [{ ...part, count: lamps - from }]
      return [part]
    })
    if (kept.length === 0) return undefined
    cut = kept.length !== copy.parts.length || kept.some((part, at) => part.count !== copy.parts?.[at]?.count)
    copy.parts = kept
  }
  const before = drawnOf(source)
  const after = drawnOf(target)
  if (copy.panel_mask && (before.width !== after.width || before.height !== after.height)) {
    delete copy.panel_mask
    cut = true
  }
  return { effect: copy, cut }
}

export function copyLayers(
  from: number,
  indices: readonly number[],
  to: number
): CopyResult | undefined {
  const devices = devicesOf(useDeviceStore.getState().draft)
  const source = devices[from]
  const target = devices[to]
  if (!source || !target) return undefined
  const room = MAXIMUM_LED_EFFECTS - (target.effects ?? []).length
  const chosen = indices.flatMap((index) => (source.effects ?? [])[index] ?? [])
  const fits = chosen.map((effect) => fitted(effect, source, target))
  const kept = fits.flatMap((entry) => (entry ? [entry] : [])).slice(0, Math.max(0, room))
  const effects = kept.map((entry) => entry.effect)
  const used = new Set(effects.flatMap((effect) => (effect.sprite ? [effect.sprite] : [])))
  const sprites = (source.sprites ?? []).filter((sprite) => sprite.id && used.has(sprite.id))
  const parts = { effects, sprites }
  if (effects.length === 0 || !profileFits(target, parts)) return undefined
  addProfile(to, parts)
  const after = (devicesOf(useDeviceStore.getState().draft)[to]?.effects ?? []).length
  const copied = after - (target.effects ?? []).length
  if (copied <= 0) return undefined
  return {
    copied,
    skipped: chosen.length - copied,
    cut: kept.some((entry) => entry.cut),
    lamps: lampsOf(target)
  }
}
