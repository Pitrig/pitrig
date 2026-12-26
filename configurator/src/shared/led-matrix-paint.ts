import { deviceFloat } from './contract-number'
import { mixed } from './led-blend'
import { glyphRow, textWidth, LED_FACES, type LedFontName } from './led-font'
import { areaOf, maskHolds, matrixLamp, shapeOf, type LampArea } from './led-render'
import { frameTimeOf } from './led-sprite'
import { place, surfaceSize, type Surface } from './led-surface'
import { wheel } from './led-rainbow'
import { rangeFraction } from './telemetry-value'
import type {
  HardwareDeviceConfiguration,
  LedEffect,
  LedSpriteConfiguration,
  RgbColor
} from './configuration-schema'

interface Panel {
  device: HardwareDeviceConfiguration
  frame: RgbColor[]
  area: LampArea
}

export function panelOf(
  device: HardwareDeviceConfiguration,
  frame: RgbColor[],
  effect: LedEffect
): Panel | undefined {
  const area = areaOf(device, effect)
  return area ? { device, frame, area } : undefined
}

function put(panel: Panel, x: number, y: number, color: RgbColor): void {
  const shape = shapeOf(panel.device)
  if (!shape) return
  if (x < 0 || y < 0 || x >= panel.area.width || y >= panel.area.height) return
  if (!maskHolds(panel.area, x, y)) return
  const lamp = matrixLamp(shape, panel.area.x + x, panel.area.y + y)
  if (lamp >= 0 && lamp < panel.frame.length) panel.frame[lamp] = color
}

export function spriteOf(
  device: HardwareDeviceConfiguration,
  id: string | undefined
): LedSpriteConfiguration | undefined {
  return (device.sprites ?? []).find((sprite) => sprite.id === id)
}

interface SpriteFrames {
  from: number
  to: number
  level: number
}

function held(frame: number): SpriteFrames {
  return { from: frame, to: frame, level: 0 }
}

function playedFrames(
  sprite: LedSpriteConfiguration,
  effect: LedEffect,
  elapsedMs: number
): SpriteFrames {
  const frames = sprite.frame_count ?? 1
  const speed = (effect.speed_ms ?? 1000) || 1000
  const timeOf = (frame: number): number => frameTimeOf(sprite, frame) || speed
  const times = Array.from({ length: frames }, (_, frame) => timeOf(frame))
  let since = elapsedMs % times.reduce((total, time) => total + time, 0)
  let from = 0
  while (from < frames - 1 && since >= timeOf(from)) {
    since -= timeOf(from)
    ++from
  }
  if (effect.sprite_blend === false) return held(from)
  return { from, to: (from + 1) % frames, level: Math.floor((since * 255) / timeOf(from)) }
}

function spriteFrames(
  sprite: LedSpriteConfiguration,
  effect: LedEffect,
  value: number | undefined,
  elapsedMs: number
): SpriteFrames {
  const frames = sprite.frame_count ?? 1
  const last = frames - 1
  if (value !== undefined && effect.sprite_scaled) {
    const fraction = rangeFraction(value, effect.minimum, effect.maximum)
    return held(Math.min(Math.trunc(deviceFloat(fraction * frames)), last))
  }
  if (value !== undefined) {
    const rounded = Math.round(value)
    return held(rounded <= 0 ? 0 : Math.min(rounded, last))
  }
  if (effect.sprite_loop && frames > 1) return playedFrames(sprite, effect, elapsedMs)
  return held(Math.min(effect.sprite_frame ?? 0, last))
}

function inkOf(
  sprite: LedSpriteConfiguration,
  digit: string | undefined,
  tint: RgbColor | undefined
): RgbColor | undefined {
  const index = Number.parseInt(digit ?? '', 16)
  const entry = (sprite.palette ?? [])[index]
  if (!Number.isInteger(index) || !entry?.color) return undefined
  return tint && Number.parseInt(entry.color.slice(-6), 16) !== 0 ? tint : entry.color
}

function inksOf(
  sprite: LedSpriteConfiguration,
  effect: LedEffect,
  value: number | undefined,
  tint: RgbColor | undefined,
  elapsedMs: number,
  size: number
): ((pixel: number) => RgbColor | undefined) | undefined {
  const pixels = sprite.pixels ?? ''
  const { from, to, level } = spriteFrames(sprite, effect, value, elapsedMs)
  if (Math.max(from, to) * size + size > pixels.length) return undefined
  return (pixel) => {
    const start = inkOf(sprite, pixels[from * size + pixel], tint)
    const end = inkOf(sprite, pixels[to * size + pixel], tint)
    if (start && end) return level === 0 ? start : mixed(start, end, level)
    return level < 128 ? start : end
  }
}

export function paintStripSprite(
  surface: Surface,
  sprite: LedSpriteConfiguration,
  effect: LedEffect,
  value: number | undefined,
  tint: RgbColor | undefined,
  elapsedMs: number
): void {
  const width = sprite.width ?? 8
  const inks = inksOf(sprite, effect, value, tint, elapsedMs, width)
  if (!inks) return
  const shown = Math.min(width, surfaceSize(surface))
  for (let lamp = 0; lamp < shown; ++lamp) {
    const ink = inks(lamp)
    if (ink) place(surface, lamp, ink)
  }
}

export function paintSprite(
  panel: Panel,
  device: HardwareDeviceConfiguration,
  effect: LedEffect,
  value: number | undefined,
  tint: RgbColor | undefined,
  elapsedMs: number
): void {
  const sprite = spriteOf(device, effect.sprite)
  if (!sprite) return
  const width = sprite.width ?? 8
  const height = sprite.height ?? 8
  const inks = inksOf(sprite, effect, value, tint, elapsedMs, width * height)
  if (!inks) return
  const originX = Math.trunc((panel.area.width - width) / 2)
  const originY = Math.trunc((panel.area.height - height) / 2)
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const ink = inks(y * width + x)
      if (ink) put(panel, originX + x, originY + y, ink)
    }
  }
}

export function paintRainbow(panel: Panel, effect: LedEffect, elapsedMs: number): void {
  const period = (effect.speed_ms ?? 1000) || 1000
  const phase = (elapsedMs % period) / period
  const diagonals = panel.area.width + panel.area.height - 1
  for (let y = 0; y < panel.area.height; ++y) {
    for (let x = 0; x < panel.area.width; ++x) {
      let rank = effect.mirrored ? Math.abs(2 * (x + y) - (diagonals - 1)) : x + y
      if (effect.inverted) rank = diagonals - 1 - rank
      put(panel, x, y, wheel(phase - rank / diagonals))
    }
  }
}

export function fontOf(effect: LedEffect): LedFontName {
  const lettering = effect.lettering ?? 'digits'
  return lettering === 'digits' ? (effect.font ?? 'regular_4x6') : lettering
}

export function paintText(
  panel: Panel,
  effect: LedEffect,
  text: string,
  color: RgbColor,
  elapsedMs: number
): void {
  const characters = [...text]
  if (characters.length === 0) return
  const font = fontOf(effect)
  const face = LED_FACES[font]
  const advance = face.width + 1
  const width = textWidth(font, characters.length)
  const drawn = { width: panel.area.width, height: panel.area.height }
  const top = Math.trunc((drawn.height - face.height) / 2)

  let left = Math.trunc((drawn.width - width) / 2)
  if (width > drawn.width) {
    const step = (effect.speed_ms ?? 1000) || 1000
    const span = width + drawn.width
    left = drawn.width - (Math.floor(elapsedMs / step) % span)
  }

  for (const [index, character] of characters.entries()) {
    const glyphLeft = left + index * advance
    if (glyphLeft >= drawn.width || glyphLeft + face.width <= 0) continue
    for (let row = 0; row < face.height; ++row) {
      const bits = glyphRow(font, character, row)
      for (let column = 0; column < face.width; ++column) {
        if ((bits & (1 << (face.width - 1 - column))) !== 0) {
          put(panel, glyphLeft + column, top + row, color)
        }
      }
    }
  }
}
