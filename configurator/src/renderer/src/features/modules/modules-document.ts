import {
  CONFIGURATION_DOCUMENTS,
  MAXIMUM_HARDWARE_DEVICES,
  MAXIMUM_LED_SPRITES,
  type HardwareDeviceConfiguration,
  type HardwareDeviceType,
  type LedEffect,
  type LedSpriteConfiguration
} from '@shared/configuration-schema'
import type { ProfileParts } from './profiles/profile-types'
import {
  BOARD_PROFILES,
  type DeviceConfiguration
} from '@shared/device'
import { documentPayloadBytes } from '@shared/configuration-documents'
import { withLabelSets } from '@shared/value-labels'
import {
  deviceShape,
  drawnSize,
  lampsOf,
  maskDigits,
  readMask,
  writeMask
} from '@shared/led-render'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { mutateDraftConfiguration } from '@/features/device/draft/mutate-draft'

const MODULES_PAYLOAD_LIMIT = CONFIGURATION_DOCUMENTS.modules.maxPayload

interface DrawnSize {
  width: number
  height: number
}

export function drawnOf(device: HardwareDeviceConfiguration): DrawnSize {
  return drawnSize(deviceShape(device))
}

function nearest(index: number, from: number, to: number): number {
  return Math.floor(((index + 0.5) * to) / from)
}

function sourcesOf(target: number, before: number, after: number): number[] {
  if (before <= after) return [nearest(target, after, before)]
  return Array.from({ length: before }, (_, source) => source).filter(
    (source) => nearest(source, before, after) === target
  )
}

function stretchGrid(
  chosen: readonly boolean[],
  before: DrawnSize,
  after: DrawnSize
): boolean[] {
  const sources = Array.from({ length: after.width * after.height }, (_, pixel) => {
    const columns = sourcesOf(pixel % after.width, before.width, after.width)
    const rows = sourcesOf(Math.floor(pixel / after.width), before.height, after.height)
    return rows.flatMap((row) => columns.map((column) => chosen[row * before.width + column]))
  })
  const touched = sources.map((pixels) => pixels.some(Boolean))
  const covered = sources.map((pixels) => pixels.every(Boolean))
  return touched.every(Boolean) && covered.some(Boolean) ? covered : touched
}

function resizeGrid(
  chosen: readonly boolean[],
  before: DrawnSize,
  after: DrawnSize
): boolean[] {
  const next: boolean[] = []
  for (let row = 0; row < after.height; ++row) {
    for (let column = 0; column < after.width; ++column) {
      const inside = row < before.height && column < before.width
      next.push(inside ? (chosen[row * before.width + column] ?? false) : false)
    }
  }
  return next
}

function carryMask(effect: LedEffect, before: DrawnSize, after: DrawnSize): void {
  const mask = effect.panel_mask
  if (!mask || mask.length !== maskDigits(before.width * before.height)) return
  const quarterTurn = after.width === before.height && after.height === before.width
  const fitGrid = quarterTurn ? stretchGrid : resizeGrid
  const chosen = fitGrid(readMask(mask, before.width * before.height), before, after)
  if (chosen.every(Boolean)) {
    delete effect.panel_mask
    return
  }
  if (!chosen.some(Boolean)) chosen[0] = true
  effect.panel_mask = writeMask(chosen)
}

function carryArea(effect: LedEffect, lamps: number): void {
  if (!effect.parts) return
  const seen = new Set<string>()
  effect.parts = effect.parts.flatMap((part) => {
    const from = Math.min(part.from ?? 0, Math.max(0, lamps - 1))
    const count = Math.max(1, Math.min(part.count ?? 1, lamps - from))
    const key = `${from}:${count}`
    if (seen.has(key)) return []
    seen.add(key)
    return [{ ...part, from, count }]
  })
}

export function carryGeometry(device: HardwareDeviceConfiguration, before: DrawnSize): void {
  const after = drawnOf(device)
  if (after.width === 0 || after.height === 0) return
  if (before.width === 0 || before.height === 0) return
  const lamps = lampsOf(device)
  for (const effect of device.effects ?? []) {
    carryMask(effect, before, after)
    carryArea(effect, lamps)
  }
}

export function devicesOf(
  draft: DeviceConfiguration | undefined
): readonly HardwareDeviceConfiguration[] {
  return draft?.hardware ?? []
}

export function ledPinsOf(draft: DeviceConfiguration | undefined): readonly number[] {
  if (!draft) return []
  return BOARD_PROFILES[draft.board]?.led.pins ?? []
}

export function freePins(
  draft: DeviceConfiguration | undefined,
  self: number
): readonly number[] {
  const taken = new Set(
    devicesOf(draft)
      .map((device, index) => (index === self ? -1 : (device.pin ?? -1)))
      .filter((pin) => pin >= 0)
  )
  return ledPinsOf(draft).filter((pin) => !taken.has(pin))
}

function shownFields(devices: readonly HardwareDeviceConfiguration[]): string[] {
  return devices.flatMap((device) =>
    (device.effects ?? []).flatMap((effect) =>
      effect.type === 'text' && effect.source?.binding ? [effect.source.binding] : []
    )
  )
}

function mutateDevices(
  mutation: (devices: HardwareDeviceConfiguration[]) => void
): void {
  mutateDraftConfiguration((configuration) => {
    const devices = [...(configuration.hardware ?? [])]
    mutation(devices)
    if (devices.length === 0) delete configuration.hardware
    else configuration.hardware = devices
    const labels = withLabelSets(configuration.labels, shownFields(devices))
    if (labels) configuration.labels = labels
  })
}

export function mutateDevice(
  index: number,
  mutation: (device: HardwareDeviceConfiguration) => void
): void {
  mutateDevices((devices) => {
    const device = devices[index]
    if (device) mutation(device)
  })
}

export function growDevice(
  index: number,
  mutation: (device: HardwareDeviceConfiguration) => void,
  shown: readonly string[] = []
): boolean {
  const store = useDraftStore.getState()
  if (!store.draft) return false
  const next = structuredClone(store.draft)
  const device = (next.hardware ?? [])[index]
  if (!device) return false
  mutation(device)
  const labels = withLabelSets(next.labels, [...shown, ...shownFields(next.hardware ?? [])])
  if (labels) next.labels = labels
  if (documentPayloadBytes(next, 'modules') > MODULES_PAYLOAD_LIMIT) return false
  store.setDraft(next)
  return true
}

export function maximumOutputsOf(draft: DeviceConfiguration | undefined): number {
  const outputs = draft
    ? BOARD_PROFILES[draft.board]?.led.outputs
    : undefined
  return Math.min(outputs ?? MAXIMUM_HARDWARE_DEVICES, MAXIMUM_HARDWARE_DEVICES)
}

export function addDevice(
  draft: DeviceConfiguration | undefined,
  type: HardwareDeviceType
): number {
  const pin = freePins(draft, -1)[0]
  if (pin === undefined) return -1
  const at = devicesOf(draft).length
  mutateDevices((devices) => {
    devices.push(
      type === 'rgb_matrix'
        ? { type, pin, width: 8, height: 8, effects: [] }
        : { type, pin, count: 16, effects: [] }
    )
  })
  return at
}

export function removeDevice(index: number): void {
  mutateDevices((devices) => {
    devices.splice(index, 1)
  })
}

export function mutateEffects(
  device: number,
  mutation: (effects: LedEffect[]) => void
): void {
  mutateDevice(device, (entry) => {
    const effects = [...(entry.effects ?? [])]
    mutation(effects)
    entry.effects = effects
  })
}

function missingSprites(
  device: HardwareDeviceConfiguration,
  parts: ProfileParts
): readonly LedSpriteConfiguration[] {
  const held = device.sprites ?? []
  return (parts.sprites ?? []).filter((sprite) => !held.some((entry) => entry.id === sprite.id))
}

export function profileFits(
  device: HardwareDeviceConfiguration,
  parts: ProfileParts
): boolean {
  return (device.sprites ?? []).length + missingSprites(device, parts).length <= MAXIMUM_LED_SPRITES
}

export function addProfile(device: number, parts: ProfileParts): void {
  const shown = parts.effects.flatMap((effect) =>
    effect.type === 'text' && effect.source?.binding ? [effect.source.binding] : []
  )
  growDevice(
    device,
    (entry) => {
      if (!profileFits(entry, parts)) return
      const missing = missingSprites(entry, parts)
      entry.effects = [...(entry.effects ?? []), ...parts.effects]
      if (missing.length > 0) entry.sprites = [...(entry.sprites ?? []), ...missing]
    },
    shown
  )
}

export function moveEffect(device: number, from: number, to: number): void {
  mutateEffects(device, (effects) => {
    const moved = effects[from]
    if (!moved || to < 0 || to >= effects.length) return
    effects.splice(from, 1)
    effects.splice(to, 0, moved)
  })
}
