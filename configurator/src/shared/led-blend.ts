import type { RgbColor } from './configuration-schema'
import { parseColor } from './color-alpha'

function channelsOf(color: RgbColor): number[] {
  const parsed = parseColor(color) ?? { r: 0, g: 0, b: 0, a: 255 }
  const lit = (level: number): number =>
    parsed.a === 255 ? level : Math.trunc((level * parsed.a + 127) / 255)
  return [lit(parsed.r), lit(parsed.g), lit(parsed.b)]
}

function colorOf(channels: readonly number[]): RgbColor {
  const hex = (value: number): string =>
    Math.max(0, Math.min(255, value)).toString(16).padStart(2, '0')
  return `#${channels.map(hex).join('')}`
}

function shade(color: RgbColor, map: (channel: number) => number): RgbColor {
  return colorOf(channelsOf(color).map(map))
}

export function mixed(from: RgbColor, to: RgbColor, level: number): RgbColor {
  const end = channelsOf(to)
  return colorOf(
    channelsOf(from).map((channel, index) =>
      Math.trunc((channel * (255 - level) + (end[index] ?? 0) * level + 127) / 255)
    )
  )
}

export function dim(color: RgbColor, level: number): RgbColor {
  const clamped = Math.max(0, Math.min(1, level))
  return shade(color, (channel) => Math.trunc(channel * clamped + 0.5))
}

export function scaled(color: RgbColor, brightness: number): RgbColor {
  return shade(color, (channel) => Math.trunc((channel * brightness + 127) / 255))
}
