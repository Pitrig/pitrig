import type { RgbColor } from './configuration-schema'

interface RgbaColor {
  r: number
  g: number
  b: number
  a: number
}

const UNSET_COLOR = '#00FFFFFF'
const CLEAR_COLOR: RgbColor = '#00FEFEFE'

const COLOR_FORM = /^#(?:[0-9a-fA-F]{2})?[0-9a-fA-F]{6}$/

export function parseColor(value: string | undefined): RgbaColor | undefined {
  if (typeof value !== 'string' || !COLOR_FORM.test(value)) return undefined
  const offset = value.length === 9 ? 3 : 1
  const level = (at: number): number => Number.parseInt(value.slice(at, at + 2), 16)
  return {
    r: level(offset),
    g: level(offset + 2),
    b: level(offset + 4),
    a: value.length === 9 ? level(1) : 255
  }
}

export function formatColor({ r, g, b, a }: RgbaColor): RgbColor {
  const pair = (level: number): string =>
    Math.min(255, Math.max(0, Math.round(level))).toString(16).padStart(2, '0')
  const alpha = Math.min(255, Math.max(0, Math.round(a)))
  const body = `${pair(r)}${pair(g)}${pair(b)}`
  return `#${alpha === 255 ? '' : pair(alpha)}${body}`.toUpperCase() as RgbColor
}

export function isSetColor<Color extends string>(value: Color | undefined): value is Color {
  return Boolean(value) && value?.toUpperCase() !== UNSET_COLOR
}

export function chosenColor(value: RgbColor): RgbColor {
  return isSetColor(value) ? value : CLEAR_COLOR
}

export function cssColor(value: string | undefined): string | undefined {
  const parsed = parseColor(value)
  if (!parsed) return value
  if (parsed.a === 255) return `#${(value as string).slice(-6)}`
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${Math.round((parsed.a / 255) * 1000) / 1000})`
}

export function opaqueColor(value: string): RgbColor {
  return `#${value.slice(-6)}`
}

export function colorAlpha(value: string | undefined): number {
  return parseColor(value)?.a ?? 255
}
