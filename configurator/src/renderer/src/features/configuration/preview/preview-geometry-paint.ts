import { colorAlpha, cssColor, isSetColor, opaqueColor } from '@shared/color-alpha'
import { blendColor } from '@shared/color-ramp'
import { type FramedWidgetConfiguration, widgetsOf } from '@shared/configuration-access'
import type { FillCorners, RgbColor, WidgetInsets } from '@shared/configuration-schema'
import type { Placement } from './canvas-geometry'

export function squareFill(configuration: {
  fill_corners?: FillCorners
  border?: { radius_px?: number }
}): boolean {
  return (
    configuration.fill_corners === 'square' && (configuration.border?.radius_px ?? 0) !== 0
  )
}

function isEllipse(configuration: FramedWidgetConfiguration): boolean {
  return configuration.type === 'shape' && configuration.kind === 'ellipse'
}

function drawsOnItself(configuration: FramedWidgetConfiguration): boolean {
  return configuration.type === 'text' || configuration.type === 'indicator'
}

export function cutsAtOutline(configuration: FramedWidgetConfiguration): boolean {
  if (!squareFill(configuration)) return false
  if ((configuration.background_inset_px ?? 0) > 0) return true
  return configuration.type === 'shape'
    ? widgetsOf(configuration).length > 0
    : !drawsOnItself(configuration)
}

export function bordersContent(configuration: FramedWidgetConfiguration): boolean {
  const insetFill = (configuration.background_inset_px ?? 0) > 0
  return squareFill(configuration) && !(insetFill && drawsOnItself(configuration))
}

export function outlineRadius(
  configuration: FramedWidgetConfiguration,
  { width, height }: Placement
): number {
  return isEllipse(configuration)
    ? Math.min(width, height) / 2
    : (configuration.border?.radius_px ?? 0)
}

export function fillRadius(configuration: FramedWidgetConfiguration, placement: Placement): number {
  return cutsAtOutline(configuration) && !isEllipse(configuration)
    ? 0
    : outlineRadius(configuration, placement)
}

export function contentArea(
  placement: Placement,
  border: number,
  padding: WidgetInsets | undefined
): Placement {
  const left = padding?.left ?? 0
  const top = padding?.top ?? 0
  const right = padding?.right ?? 0
  const bottom = padding?.bottom ?? 0
  return {
    x: placement.x + border + left,
    y: placement.y + border + top,
    width: Math.max(0, placement.width - 2 * border - left - right),
    height: Math.max(0, placement.height - 2 * border - top - bottom)
  }
}

export function cornerRadii(
  radius: number,
  width: number,
  height: number
): { rx: number; ry: number } {
  const clamped = Math.max(0, Math.min(radius, width / 2, height / 2))
  return { rx: clamped, ry: clamped }
}

export function backgroundRect(
  placement: Placement,
  border: number,
  radius: number,
  inset: number
): Placement & { rx: number } {
  const edge = inset > 0 ? border + inset : 0
  return {
    x: placement.x + edge,
    y: placement.y + edge,
    width: Math.max(0, placement.width - 2 * edge),
    height: Math.max(0, placement.height - 2 * edge),
    rx: Math.max(0, radius - inset)
  }
}

export function authoredColor<Color extends string>(color: Color | undefined): Color | undefined {
  return isSetColor(color) ? color : undefined
}

export function paintedColor(color: string | undefined): string | undefined {
  return cssColor(authoredColor(color))
}

export function laidOver(color: string | undefined, behind: string): string {
  if (!isSetColor(color)) return behind
  const opaque = opaqueColor(color)
  const alpha = colorAlpha(color)
  return alpha === 255 ? opaque : (blendColor(behind as RgbColor, opaque, alpha / 255) ?? behind)
}

export function gradientPaint(
  id: string,
  color: string,
  gradientColor: string | undefined
): { paint: string; definition: boolean } {
  const gradient = isSetColor(gradientColor)
  return { paint: gradient ? `url(#${id})` : color, definition: gradient }
}
