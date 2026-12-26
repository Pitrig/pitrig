import {
  MAXIMUM_LED_SPRITES,
  type HardwareDeviceConfiguration,
  type LedSpriteConfiguration,
  type RgbColor
} from '@shared/configuration-schema'
import {
  TRANSPARENT_INK,
  USABLE_PALETTE,
  digitOf,
  emptySprite,
  fitsSpriteId,
  freeSpriteId,
  insertFrame,
  maxFramesFor,
  moveFrame,
  pixelsOf,
  remapPixels,
  removeFrame,
  resizePixels,
  spriteGeometry,
  withFrame,
  withPixel
} from '@shared/led-sprite'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { growDevice, mutateDevice } from '../modules-document'
import { wholeValue } from '../field-values'
import { changeFrameTimes } from './frame-times'

export const NEW_SPRITE_PALETTE: readonly RgbColor[] = [
  '#000000',
  '#ffffff',
  '#ff1744',
  '#ffd600',
  '#00c853',
  '#2979ff'
]

export function spritesOf(
  device: HardwareDeviceConfiguration
): readonly LedSpriteConfiguration[] {
  return device.sprites ?? []
}

export function spriteNameFor(device: HardwareDeviceConfiguration, wanted: string): string {
  return freeSpriteId(
    spritesOf(device).map((sprite) => sprite.id),
    wanted
  )
}

export function canAddSprite(device: HardwareDeviceConfiguration): boolean {
  return spritesOf(device).length < MAXIMUM_LED_SPRITES
}

function editSprite(
  device: HardwareDeviceConfiguration,
  at: number,
  mutation: (sprite: LedSpriteConfiguration) => void
): void {
  const sprite = (device.sprites ?? [])[at]
  if (!sprite) return
  mutation(sprite)
  clampFrameReferences(device, sprite.id)
}

function mutateSprite(
  output: number,
  at: number,
  mutation: (sprite: LedSpriteConfiguration) => void
): void {
  mutateDevice(output, (device) => editSprite(device, at, mutation))
}

function growSprite(
  output: number,
  at: number,
  mutation: (sprite: LedSpriteConfiguration) => void
): void {
  growDevice(output, (device) => editSprite(device, at, mutation))
}

function clampFrameReferences(device: HardwareDeviceConfiguration, id: string): void {
  const sprite = (device.sprites ?? []).find((entry) => entry.id === id)
  const frames = sprite ? spriteGeometry(sprite).frames : 1
  device.effects = (device.effects ?? []).map((effect) => {
    if (effect.sprite !== id || (effect.sprite_frame ?? 0) < frames) return effect
    return { ...effect, sprite_frame: Math.max(0, frames - 1) }
  })
}

export function addSprite(
  output: number,
  device: HardwareDeviceConfiguration,
  sprite: LedSpriteConfiguration
): number {
  const at = spritesOf(device).length
  if (at >= MAXIMUM_LED_SPRITES) return -1
  const added = growDevice(output, (entry) => {
    entry.sprites = [...(entry.sprites ?? []), sprite]
  })
  return added ? at : -1
}

export function addBlankSprite(
  output: number,
  device: HardwareDeviceConfiguration,
  width: number,
  height: number
): number {
  return addSprite(
    output,
    device,
    emptySprite(spriteNameFor(device, 'picture'), width, height, NEW_SPRITE_PALETTE)
  )
}

export function duplicateSprite(
  output: number,
  device: HardwareDeviceConfiguration,
  at: number
): number {
  const source = spritesOf(device)[at]
  if (!source) return -1
  return addSprite(output, device, {
    ...structuredClone(source),
    id: spriteNameFor(device, `${source.id} copy`)
  })
}

export function removeSprite(output: number, at: number): void {
  mutateDevice(output, (device) => {
    const sprites = [...(device.sprites ?? [])]
    sprites.splice(at, 1)
    if (sprites.length === 0) delete device.sprites
    else device.sprites = sprites
  })
}

export function renameSprite(
  output: number,
  device: HardwareDeviceConfiguration,
  at: number,
  name: string
): boolean {
  const trimmed = name.trim()
  const current = spritesOf(device)[at]?.id
  if (!current || trimmed.length === 0 || trimmed === current) return false
  if (!fitsSpriteId(trimmed)) return false
  if (spritesOf(device).some((sprite) => sprite.id === trimmed)) return false
  mutateDevice(output, (entry) => {
    const sprites = [...(entry.sprites ?? [])]
    const sprite = sprites[at]
    if (!sprite) return
    sprites[at] = { ...sprite, id: trimmed }
    entry.sprites = sprites
    entry.effects = (entry.effects ?? []).map((effect) =>
      effect.sprite === current ? { ...effect, sprite: trimmed } : effect
    )
  })
  return true
}

export function resizeSprite(
  output: number,
  at: number,
  width: number,
  height: number
): void {
  growSprite(output, at, (sprite) => {
    const frames = Math.min(spriteGeometry(sprite).frames, maxFramesFor(width, height))
    changeFrameTimes(sprite, (times) => times.splice(frames))
    sprite.pixels = resizePixels(sprite, width, height, frames)
    sprite.width = width
    sprite.height = height
    sprite.frame_count = frames
  })
}

export function paintPixel(
  output: number,
  at: number,
  frame: number,
  pixel: number,
  ink: number
): void {
  mutateSprite(output, at, (sprite) => {
    sprite.pixels = withPixel(sprite, frame, pixel, ink)
  })
}

export function fillFrame(output: number, at: number, frame: number, ink: number): void {
  mutateSprite(output, at, (sprite) => {
    const area = (sprite.width ?? 8) * (sprite.height ?? 8)
    sprite.pixels = withFrame(sprite, frame, digitOf(ink).repeat(area))
  })
}

export function addFrame(output: number, at: number, after: number, copy: boolean): void {
  growSprite(output, at, (sprite) => {
    const { width, height, frames } = spriteGeometry(sprite)
    if (frames >= maxFramesFor(width, height)) return
    changeFrameTimes(sprite, (times) =>
      times.splice(after + 1, 0, copy ? (times[after] ?? 0) : 0)
    )
    sprite.pixels = insertFrame(sprite, after, copy)
    sprite.frame_count = frames + 1
  })
}

export function dropFrame(output: number, at: number, frame: number): void {
  mutateSprite(output, at, (sprite) => {
    const { frames } = spriteGeometry(sprite)
    if (frames <= 1) return
    changeFrameTimes(sprite, (times) => times.splice(frame, 1))
    sprite.pixels = removeFrame(sprite, frame)
    sprite.frame_count = frames - 1
  })
}

export function reorderFrame(output: number, at: number, from: number, to: number): void {
  mutateSprite(output, at, (sprite) => {
    changeFrameTimes(sprite, (times) => times.splice(to, 0, ...times.splice(from, 1)))
    sprite.pixels = moveFrame(sprite, from, to)
  })
}

export function setFrameTime(output: number, at: number, frame: number, value: number): void {
  mutateSprite(output, at, (sprite) =>
    changeFrameTimes(sprite, (times) => {
      times[frame] = wholeValue('LedFrameTime', 'ms', value)
    })
  )
}

export function setInkColor(
  output: number,
  at: number,
  ink: number,
  color: RgbColor
): void {
  mutateSprite(output, at, (sprite) => {
    const palette = [...(sprite.palette ?? [])]
    if (!palette[ink]) return
    palette[ink] = { color }
    sprite.palette = palette
  })
}

export function addInk(output: number, at: number, color: RgbColor): void {
  growSprite(output, at, (sprite) => {
    const palette = [...(sprite.palette ?? [])]
    if (palette.length >= USABLE_PALETTE) return
    sprite.palette = [...palette, { color }]
  })
}

export function removeInk(output: number, at: number, ink: number): void {
  mutateSprite(output, at, (sprite) => {
    const palette = [...(sprite.palette ?? [])]
    if (palette.length <= 1 || !palette[ink]) return
    palette.splice(ink, 1)
    sprite.palette = palette
    sprite.pixels = remapPixels(
      pixelsOf(sprite),
      Array.from({ length: TRANSPARENT_INK + 1 }, (_, entry) => {
        if (entry === ink || entry === TRANSPARENT_INK) return TRANSPARENT_INK
        return entry > ink ? entry - 1 : entry
      })
    )
  })
}

export function beginStroke(): void {
  useDraftStore.getState().beginEdit()
}

export function endStroke(): void {
  useDraftStore.getState().endEdit()
}
