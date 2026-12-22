import { memo } from 'react'

import type { WidgetConfiguration } from '@shared/configuration-schema'

import { completePlacement } from '../../dashboard-editor'
import { ArcPreview, BarPreview, GraphPreview } from './gauge-previews'
import { IndicatorPreview } from './indicator-preview'
import { ImagePreview } from './ImagePreview'
import { cornerRadii, laidOver, squareFill } from '../preview-geometry-paint'
import { type PreviewValues, authoredStyleOf } from '../values/preview-values'
import { TextWidgetPreview } from './TextPreview'
import { TablePreview } from './table-preview'
import { TrackMapPreview } from '../track-map/track-map-preview'
import { CaptionPreview, ShapePreview } from './widget-previews'

function paintsBehindChildren(widget: WidgetConfiguration): boolean {
  return widget.type !== 'slot' && (widget.background_inset_px ?? 0) === 0
}

export const WidgetBody = memo(function WidgetBody({
  configuration,
  values,
  clipId,
  behind,
  ancestors = []
}: {
  configuration: WidgetConfiguration
  values: PreviewValues
  clipId: string
  behind: string
  ancestors?: readonly WidgetConfiguration[]
}): React.JSX.Element | null {
  const box = completePlacement(configuration.placement)
  const clipCorner = squareFill(configuration) ? (configuration.border?.radius_px ?? 0) : 0
  const style = values.styleFor(configuration, authoredStyleOf(configuration))
  if (!style.visible) return null
  const around = ancestors.map((widget) => ({
    widget,
    style: values.styleFor(widget, authoredStyleOf(widget))
  }))
  if (around.some((ancestor) => !ancestor.style.visible)) return null
  const behindWidget = around.reduce(
    (color, ancestor) =>
      paintsBehindChildren(ancestor.widget)
        ? laidOver(ancestor.style.backgroundColor, color)
        : color,
    behind
  )
  const captioned = configuration.type !== 'slot'
  return (
    <>
      {box ? (
        <clipPath id={clipId}>
          <rect {...box} {...cornerRadii(clipCorner, box.width, box.height)} />
        </clipPath>
      ) : null}
      <g clipPath={box ? `url(#${clipId})` : undefined}>
        {configuration.type === 'bar' ? (
          <BarPreview configuration={configuration} values={values} style={style} />
        ) : configuration.type === 'arc' ? (
          <ArcPreview configuration={configuration} values={values} style={style} />
        ) : configuration.type === 'indicator' ? (
          <IndicatorPreview configuration={configuration} values={values} style={style} />
        ) : configuration.type === 'graph' ? (
          <GraphPreview configuration={configuration} style={style} behind={behindWidget} />
        ) : configuration.type === 'image' ? (
          <ImagePreview configuration={configuration} values={values} style={style} />
        ) : configuration.type === 'track_map' ? (
          <TrackMapPreview configuration={configuration} values={values} style={style} behind={behindWidget} />
        ) : configuration.type === 'table' ? (
          <TablePreview configuration={configuration} values={values} style={style} />
        ) : configuration.type === 'shape' ? (
          <ShapePreview configuration={configuration} style={style} />
        ) : configuration.type === 'slot' ? null : (
          <TextWidgetPreview configuration={configuration} values={values} style={style} />
        )}
      </g>
      {captioned ? (
        <CaptionPreview
          configuration={configuration}
          values={values}
          style={style}
          behind={behindWidget}
        />
      ) : null}
    </>
  )
})
