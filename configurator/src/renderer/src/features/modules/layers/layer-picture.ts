import type {
  HardwareDeviceConfiguration,
  LedEffect,
  LedSpriteConfiguration,
  RgbColor
} from '@shared/configuration-schema'
import { dim } from '@shared/led-blend'
import { spriteOf } from '@shared/led-matrix-paint'
import { paintOutput } from '@shared/led-paint'
import { OFF, areaOf, isMatrix } from '@shared/led-render'

type Picture = readonly RgbColor[]

const FULL_BRIGHTNESS = 255
const SAMPLE_VALUE = '8'
const DEFAULT_SPEED_MS = 1000

function readsValue(effect: LedEffect): boolean {
  return Boolean(effect.source?.binding)
}

function paintedAlone(
  device: HardwareDeviceConfiguration,
  effect: LedEffect,
  elapsedMs = 0
): Picture {
  const still = { ...effect, blink_ms: 0, color_rules: [] }
  const painted = paintOutput(
    { ...device, brightness: FULL_BRIGHTNESS, effects: [still] },
    { elapsedMs, valueText: [readsValue(effect) ? SAMPLE_VALUE : undefined] }
  )
  return painted.map((color) => dim(color, 1))
}

function framesToTry({ frame_count = 1 }: LedSpriteConfiguration, effect: LedEffect): number[] {
  const frames = Array.from({ length: frame_count }, (_, frame) => frame)
  if (readsValue(effect) && effect.sprite_scaled) return frames.reverse()
  if (readsValue(effect) || effect.sprite_loop) return frames
  return [effect.sprite_frame ?? 0]
}

function spritePicture(device: HardwareDeviceConfiguration, effect: LedEffect): Picture {
  const sprite = spriteOf(device, effect.sprite)
  if (!sprite) return []
  const held = { ...effect, source: {}, sprite_loop: false }
  const frames = framesToTry(sprite, effect)
  const paintedFrame = (frame: number): Picture =>
    paintedAlone(device, { ...held, sprite_frame: frame })
  const isLit = (frame: number): boolean =>
    paintedAlone(device, { ...held, sprite_frame: frame, background_color: OFF }).some(
      (color) => color !== OFF
    )
  const background = paintedAlone(device, { ...held, sprite: '' })
  const coversBackground = (frame: number): boolean =>
    paintedFrame(frame).some((color, lamp) => color !== background[lamp])
  return paintedFrame(frames.find(isLit) ?? frames.find(coversBackground) ?? frames[0] ?? 0)
}

function textPicture(device: HardwareDeviceConfiguration, effect: LedEffect): Picture {
  const speed = effect.speed_ms || DEFAULT_SPEED_MS
  const firstLetterAtEdge = (areaOf(device, effect)?.width ?? 0) * speed
  return paintedAlone(device, effect, firstLetterAtEdge)
}

export function layerPicture(
  device: HardwareDeviceConfiguration,
  effect: LedEffect
): Picture | undefined {
  if (!isMatrix(device)) return undefined
  if (effect.type === 'sprite') return spritePicture(device, effect)
  return effect.type === 'text' ? textPicture(device, effect) : undefined
}
