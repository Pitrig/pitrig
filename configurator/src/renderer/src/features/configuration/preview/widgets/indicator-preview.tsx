import { cssColor } from '@shared/color-alpha'
import { useId } from 'react'
import { type IndicatorWidgetConfiguration, WIDGET_DEFAULTS } from '@shared/configuration-schema'
import { deviceFloat } from '@shared/contract-number'
import { arcSlices, stripLampLength } from '@shared/indicator-lamps'
import { rangeFraction } from '@shared/telemetry-value'
import { completePlacement } from '../../dashboard-editor'
import { arcPath, ringGeometry } from './arc-geometry'
import { WidgetFrameShape } from './frame-shape'
import { markupId } from '../canvas-geometry'
import { contentArea, cornerRadii } from '../preview-geometry-paint'
import { type PreviewStyle, type PreviewValues, normalizeColor } from '../values/preview-values'

export function IndicatorPreview({
  configuration,
  values,
  style
}: {
  configuration: IndicatorWidgetConfiguration
  values: PreviewValues
  style: PreviewStyle
}): React.JSX.Element | null {
  const clipId = markupId(useId())
  const placement = completePlacement(configuration.placement)
  const segments = configuration.segments ?? []
  if (!placement || segments.length === 0) return null
  const strip = contentArea(placement, configuration.border?.width_px ?? 0, configuration.padding)
  const gap = configuration.segment_gap_px ?? WIDGET_DEFAULTS.indicator.segment_gap_px
  const off = normalizeColor(configuration.off_color)
  const unlitPainted = off !== undefined && off !== 'transparent'
  const value = values.numberFor(configuration.source)
  const fraction = rangeFraction(value ?? 0, configuration.minimum, configuration.maximum)
  const inverted = configuration.inverted ?? false
  const blinkMs = configuration.blink_ms ?? 0
  const blinking =
    value !== undefined && blinkMs > 0 && fraction >= deviceFloat(configuration.blink_threshold ?? WIDGET_DEFAULTS.indicator.blink_threshold)
  const blinkVisible = !blinking || Math.floor(values.elapsedMs() / blinkMs) % 2 === 0
  const slotOf = (index: number): number => (inverted ? segments.length - 1 - index : index)
  const lampColor = (index: number): string | undefined => {
    const lit =
      value !== undefined &&
      blinkVisible &&
      fraction >= deviceFloat(segments[index]?.threshold ?? 0)
    if (lit) return cssColor(segments[index]?.color ?? '#00C853')
    return unlitPainted ? (off) : undefined
  }

  if ((configuration.shape ?? 'strip') === 'arc') {
    const thickness = configuration.thickness_px ?? WIDGET_DEFAULTS.indicator.thickness_px
    const { radius, centerX, centerY } = ringGeometry(strip, thickness, configuration)
    const slices = arcSlices(
      segments.length,
      configuration.center_angle_deg ?? WIDGET_DEFAULTS.indicator.center_angle_deg,
      Math.min(configuration.sector_deg ?? WIDGET_DEFAULTS.indicator.sector_deg, 360),
      gap,
      radius
    )
    return (
      <WidgetFrameShape placement={placement} configuration={configuration} style={style}>
        <clipPath id={clipId}>
          <rect x={placement.x} y={placement.y} width={placement.width} height={placement.height} />
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
          {segments.map((_, index) => {
            const slice = slices[slotOf(index)]
            const color = lampColor(index)
            if (!slice || !color) return null
            return (
              <path
                key={index}
                d={arcPath(centerX, centerY, radius, slice.start, slice.sweep)}
                fill="none"
                stroke={color}
                strokeWidth={thickness}
                strokeLinecap={(configuration.segment_radius_px ?? 0) > 0 ? 'round' : 'butt'}
              />
            )
          })}
        </g>
      </WidgetFrameShape>
    )
  }

  const horizontal = (configuration.orientation ?? 'horizontal') === 'horizontal'
  const span = horizontal ? strip.width : strip.height
  const length = stripLampLength(segments.length, gap, span)
  if (length <= 0) return null

  return (
    <WidgetFrameShape placement={placement} configuration={configuration} style={style}>
      {segments.map((_, index) => {
        const color = lampColor(index)
        if (!color) return null
        const offset = slotOf(index) * (length + gap)
        const lamp = {
          x: horizontal ? strip.x + offset : strip.x,
          y: horizontal ? strip.y : strip.y + strip.height - offset - length,
          width: horizontal ? length : strip.width,
          height: horizontal ? strip.height : length
        }
        return (
          <rect
            key={index}
            {...lamp}
            {...cornerRadii(configuration.segment_radius_px ?? 0, lamp.width, lamp.height)}
            fill={color}
          />
        )
      })}
    </WidgetFrameShape>
  )
}
