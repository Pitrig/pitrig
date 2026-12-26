import { cssColor } from '@shared/color-alpha'
import { useId } from 'react'
import { type GradientDirection } from '@shared/configuration-schema'
import { type ResolvedStyle } from '@shared/widget-style'
import { type Placement, markupId } from '../canvas-geometry'
import type { PaintStep } from '../preview-layers'
import { DEFAULT_BORDER_COLOR } from '../preview-theme'
import type { FramedWidgetConfiguration } from '@shared/configuration-access'
import {
  backgroundRect,
  bordersContent,
  cornerRadii,
  fillRadius,
  gradientPaint,
  outlineRadius,
  paintedColor
} from '../preview-geometry-paint'

function GradientDefinition({
  id,
  from,
  to,
  direction
}: {
  id: string
  from: string
  to: string
  direction: GradientDirection | undefined
}): React.JSX.Element {
  const horizontal = direction === 'horizontal'
  return (
    <linearGradient id={id} x1="0" y1="0" x2={horizontal ? '1' : '0'} y2={horizontal ? '0' : '1'}>
      <stop offset="0%" stopColor={from} />
      <stop offset="100%" stopColor={to} />
    </linearGradient>
  )
}

export function TrackGradientDefinition({
  id,
  from,
  via,
  to,
  x1,
  y1,
  x2,
  y2
}: {
  id: string
  from: string
  via: string | undefined
  to: string
  x1: number
  y1: number
  x2: number
  y2: number
}): React.JSX.Element {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
      <stop offset="0%" stopColor={from} />
      {via !== undefined ? <stop offset="50%" stopColor={via} /> : null}
      <stop offset="100%" stopColor={to} />
    </linearGradient>
  )
}

export function WidgetFrameShape({
  placement,
  configuration,
  style,
  part,
  children
}: {
  placement: Placement
  configuration: FramedWidgetConfiguration
  style: ResolvedStyle
  part?: PaintStep['part']
  children?: React.ReactNode
}): React.JSX.Element {
  const gradientId = markupId(useId())
  const borderWidth = configuration.border?.width_px ?? 0
  const borderPart = bordersContent(configuration) ? 'over' : 'under'
  const background = part === 'over' ? undefined : paintedColor(style.backgroundColor)
  const box = backgroundRect(
    placement,
    borderWidth,
    fillRadius(configuration, placement),
    configuration.background_inset_px ?? 0
  )
  const fill = gradientPaint(gradientId, background ?? 'none', configuration.background_grad_color)
  const border =
    borderWidth > 0 && (part ?? borderPart) === borderPart ? (
      <rect
        x={placement.x + borderWidth / 2}
        y={placement.y + borderWidth / 2}
        width={placement.width - borderWidth}
        height={placement.height - borderWidth}
        {...cornerRadii(
          outlineRadius(configuration, placement) - borderWidth / 2,
          placement.width - borderWidth,
          placement.height - borderWidth
        )}
        fill="none"
        stroke={cssColor(style.borderColor ?? DEFAULT_BORDER_COLOR)}
        strokeWidth={borderWidth}
      />
    ) : null
  return (
    <>
      {background && fill.definition ? (
        <GradientDefinition
          id={gradientId}
          from={background}
          to={cssColor(configuration.background_grad_color) as string}
          direction={configuration.background_grad_dir}
        />
      ) : null}
      {background ? (
        <rect
          {...box}
          {...cornerRadii(box.rx, box.width, box.height)}
          fill={fill.paint}
        />
      ) : null}
      {borderPart === 'under' ? border : null}
      {children}
      {borderPart === 'over' ? border : null}
    </>
  )
}
