import {
  CONFIGURATION_DOCUMENTS,
  MAXIMUM_HARDWARE_DEVICES,
  type HardwareDeviceConfiguration,
  type HardwareDeviceType,
  type LedEffect
} from '@shared/configuration-schema'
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
import { dropEmptyGroups } from './layers/group-names'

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

function settle(configuration: DeviceConfiguration): void {
  const devices = configuration.hardware ?? []
  if (devices.length === 0) delete configuration.hardware
  const labels = withLabelSets(configuration.labels, shownFields(devices))
  if (labels) configuration.labels = labels
  dropEmptyGroups(configuration)
}

export function mutateModules(mutation: (configuration: DeviceConfiguration) => void): void {
  mutateDraftConfiguration((configuration) => {
    dropEmptyGroups(configuration)
    mutation(configuration)
    settle(configuration)
  })
}

function mutateDevices(
  mutation: (devices: HardwareDeviceConfiguration[]) => void
): void {
  mutateModules((configuration) => {
    const devices = [...(configuration.hardware ?? [])]
    mutation(devices)
    configuration.hardware = devices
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
  mutation: (device: HardwareDeviceConfiguration, configuration: DeviceConfiguration) => void
): boolean {
  const store = useDraftStore.getState()
  if (!store.draft) return false
  const next = structuredClone(store.draft)
  const device = (next.hardware ?? [])[index]
  if (!device) return false
  dropEmptyGroups(next)
  mutation(device, next)
  settle(next)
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
