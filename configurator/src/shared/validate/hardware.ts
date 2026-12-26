import {
  FIELD_RANGES,
  LED_CHIP_VALUES,
  LED_COLOR_ORDER_VALUES,
  LED_PALETTE_SIZE,
  LED_SEGMENT_DIRECTION_VALUES,
  MATRIX_ORDER_VALUES,
  MATRIX_ORIGIN_VALUES,
  MAXIMUM_HARDWARE_DEVICES,
  MAXIMUM_LEDS_PER_OUTPUT,
  MAXIMUM_LEDS_TOTAL,
  MAXIMUM_LED_EFFECTS,
  MAXIMUM_LED_SEGMENTS,
  MAXIMUM_LED_SPRITES,
  MAXIMUM_LED_SPRITE_FRAMES,
  MAXIMUM_MATRIX_SIDE,
  type ApplicationConfiguration,
  type HardwareDeviceConfiguration,
  type LedEffect,
  type LedSpriteConfiguration
} from '../configuration-schema'
import { BOARD_PROFILES } from '../device'
import { isMatrix, lampsOf } from '../led-render'
import { findEffectError } from './led-values'
import { findBoundError } from './ranges'
import { badColors, badEnum, badList, shownId, type UnknownNames } from './values'
import { t } from '../ui-text'

function findListError(device: HardwareDeviceConfiguration, label: string): string | undefined {
  return (
    badList(device.segments, MAXIMUM_LED_SEGMENTS, label, 'runs') ??
    badList(device.sprites, MAXIMUM_LED_SPRITES, label, 'sprites') ??
    badList(device.effects, MAXIMUM_LED_EFFECTS, label, 'layers') ??
    badList(device.more_effects, MAXIMUM_LED_EFFECTS, label, 'layers')
  )
}

function findEnumError(device: HardwareDeviceConfiguration, label: string): string | undefined {
  return (
    badEnum(device.chip, LED_CHIP_VALUES, label, 'chip') ??
    badEnum(device.color_order, LED_COLOR_ORDER_VALUES, label, 'color_order') ??
    badEnum(device.order, MATRIX_ORDER_VALUES, label, 'order') ??
    badEnum(device.origin, MATRIX_ORIGIN_VALUES, label, 'origin')
  )
}

function findSegmentError(device: HardwareDeviceConfiguration, label: string): string | undefined {
  const segments = device.segments ?? []
  if (segments.length === 0) return undefined
  if (isMatrix(device)) {
    return t('validation.hardware.labelIsAMatrixWhose', { label: label })
  }
  let arranged = 0
  for (const [index, segment] of segments.entries()) {
    const run = `${label} run ${index + 1}`
    const boundError = findBoundError(segment, FIELD_RANGES['LedSegmentConfiguration'], run)
    if (boundError) return boundError
    const enumError = badEnum(segment.direction, LED_SEGMENT_DIRECTION_VALUES, run, 'direction')
    if (enumError) return enumError
    arranged += segment.count ?? 1
  }
  const lamps = device.count ?? 1
  if (arranged !== lamps) {
    return t('validation.hardware.labelArrangesArrangedLampsOver', { label: label, arranged: arranged, lamps: lamps })
  }
  return undefined
}

function findFrameTimeError(sprite: LedSpriteConfiguration, owner: string): string | undefined {
  const frames = sprite.frame_count ?? 1
  const times = sprite.frame_times
  const listError = badList(times, MAXIMUM_LED_SPRITE_FRAMES, owner, { field: 'frame_times' })
  if (listError) return listError
  if ((times ?? []).length > frames) {
    return t('validation.hardware.ownerTimesMoreFrames', { owner, length: (times ?? []).length, frames })
  }
  for (const [index, time] of (times ?? []).entries()) {
    const frame = t('validation.hardware.frameOfOwner', { number: index + 1, owner })
    const boundError = findBoundError(time, FIELD_RANGES['LedFrameTime'], frame)
    if (boundError) return boundError
  }
  return undefined
}

function findSpriteError(device: HardwareDeviceConfiguration, label: string): string | undefined {
  const sprites = device.sprites ?? []
  const seen = new Set<string>()
  for (const sprite of sprites) {
    const id = sprite.id ?? ''
    if (!id) return t('validation.hardware.labelCarriesASpriteWith', { label: label })
    if (seen.has(id)) return t('validation.hardware.labelCarriesTwoSpritesNamed', { label: label, id: shownId(id) })
    seen.add(id)
    const owner = t('validation.hardware.spriteId', { id: shownId(id) })
    const boundError = findBoundError(sprite, FIELD_RANGES['LedSpriteConfiguration'], owner)
    if (boundError) return boundError
    if (isMatrix(device) && (sprite.width ?? 8) > MAXIMUM_MATRIX_SIDE) {
      return t('validation.hardware.ownerIsWiderThanAPanel', { owner, side: MAXIMUM_MATRIX_SIDE })
    }
    if (!isMatrix(device) && (sprite.height ?? 8) !== 1) {
      return t('validation.hardware.ownerOnAStripIsOneRow', { owner })
    }
    const listError = badList(sprite.palette, LED_PALETTE_SIZE, owner, 'paletteColours')
    if (listError) return listError
    const colorError = badColors(sprite, owner)
    if (colorError) return colorError
    const timeError = findFrameTimeError(sprite, owner)
    if (timeError) return timeError
    const palette = sprite.palette ?? []
    if (palette.length === 0) return t('validation.hardware.ownerNamesNoPaletteColours', { owner: owner })
    const pixels = sprite.pixels ?? ''
    const expected = (sprite.width ?? 8) * (sprite.height ?? 8) * (sprite.frame_count ?? 1)
    if (pixels.length !== expected) {
      return t('validation.hardware.ownerCarriesLengthPixelDigits', { owner: owner, length: pixels.length, expected: expected })
    }
    for (const digit of pixels) {
      if (!Number.isInteger(Number.parseInt(digit, 16))) {
        return t('validation.hardware.ownerCarriesDigitWhichIs', { owner: owner, digit: JSON.stringify(digit) })
      }
    }
  }
  return undefined
}

export function labelOfDevice(device: HardwareDeviceConfiguration | undefined, index: number): string {
  return device?.id ? t('validation.hardware.deviceId', { id: device.id }) : t('common.deviceNumber', { number: index + 1 })
}

export function labelOfEffect(effect: LedEffect, index: number, label: string): string {
  const layer = effect?.id ? t('validation.hardware.layerId', { id: effect.id }) : t('common.layerNumber', { number: index + 1 })
  return t('validation.hardware.layerOfLabel', { layer: layer, label: label })
}

export function findHardwareError(
  configuration: ApplicationConfiguration,
  unknownNames: UnknownNames
): string | undefined {
  const devices = configuration.hardware
  if (devices === undefined) return undefined
  if (!Array.isArray(devices)) return t('validation.hardware.theHardwareSectionMustBe')
  const profile = BOARD_PROFILES[configuration.board]
  const outputs = Math.min(profile?.led.outputs ?? MAXIMUM_HARDWARE_DEVICES, MAXIMUM_HARDWARE_DEVICES)
  if (devices.length > outputs) {
    return t('validation.hardware.theConfigurationDeclaresLengthDevices', { length: devices.length, outputs: outputs })
  }
  const pins = new Set<number>()
  let total = 0
  for (const [index, device] of devices.entries()) {
    const label = labelOfDevice(device, index)
    if (device?.type === undefined) {
      return t('validation.hardware.labelNamesNoTypeSo', { label: label })
    }
    if (device.type !== 'rgb_strip' && device.type !== 'rgb_matrix') {
      return t('validation.hardware.labelIsATypePeripheral', { label: label, type: JSON.stringify(device.type) })
    }
    const listError = findListError(device, label)
    if (listError) return listError
    const enumError = findEnumError(device, label)
    if (enumError) return enumError
    const boundError = findBoundError(device, FIELD_RANGES['HardwareDeviceConfiguration'], label)
    if (boundError) return boundError
    const pin = device.pin ?? -1
    if (profile && !profile.led.pins.includes(pin)) {
      return profile.led.pins.length === 0
        ? t('validation.hardware.labelNamesPinPinBut', { label: label, pin: pin })
        : t('validation.hardware.labelNamesPinPinThis', { label: label, pin: pin, join: profile.led.pins.join(', ') })
    }
    if (pins.has(pin)) return t('validation.hardware.twoDevicesAreWiredTo', { pin: pin })
    pins.add(pin)
    if (isMatrix(device) && (device.rotation_deg ?? 0) % 90 !== 0) {
      return t('validation.hardware.labelIsRotatedByRotation', { label: label, rotation_deg: device.rotation_deg ?? 0 })
    }
    const segmentError = findSegmentError(device, label)
    if (segmentError) return segmentError
    const lamps = lampsOf(device)
    if (lamps === 0 || lamps > MAXIMUM_LEDS_PER_OUTPUT) {
      return t('validation.hardware.labelDrivesLampsLampsOne', { label: label, lamps: lamps, mAXIMUM_LEDS_PER_OUTPUT: MAXIMUM_LEDS_PER_OUTPUT })
    }
    const spriteError = findSpriteError(device, label)
    if (spriteError) return spriteError
    for (const [order, effect] of (device.effects ?? []).entries()) {
      const effectError = findEffectError(device, effect, labelOfEffect(effect, order, label), unknownNames)
      if (effectError) return effectError
    }
    total += lamps
  }
  if (total > MAXIMUM_LEDS_TOTAL) {
    return t('validation.hardware.theConfigurationDrivesTotalLamps', { total: total, mAXIMUM_LEDS_TOTAL: MAXIMUM_LEDS_TOTAL })
  }
  return undefined
}
