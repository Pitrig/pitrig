import { memo } from 'react'

import type { WidgetConfiguration } from '@shared/configuration-schema'
import type { FramedWidgetConfiguration } from '@shared/configuration-access'

import { completePlacement } from '../../dashboard-editor'
import type { Placement } from '../canvas-geometry'
import type { PaintStep } from '../preview-layers'
import { ArcPreview, BarPreview, GraphPreview } from './gauge-previews'
import { IndicatorPreview } from './indicator-preview'
import { ImagePreview } from './ImagePreview'
import { WidgetFrameShape } from './frame-shape'
import { cornerRadii, cutsAtOutline, laidOver, outlineRadius } from '../preview-geometry-paint'
import { type PreviewStyle, type PreviewValues, authoredStyleOf } from '../values/preview-values'
import { TextWidgetPreview } from './TextPreview'
import { TablePreview } from './table-preview'
import { TrackMapPreview } from '../track-map/track-map-preview'
import { CaptionPreview } from './widget-previews'

function paintsBehindChildren(widget: WidgetConfiguration): boolean {
  return widget.type !== 'slot' && (widget.background_inset_px ?? 0) === 0
}

export const WidgetBody = memo(function WidgetBody({
  configuration,
  values,
  clipId,
  behind,
  ancestors = [],
  part
}: {
  configuration: WidgetConfiguration
  values: PreviewValues
  clipId: string
  behind: string
  ancestors?: readonly WidgetConfiguration[]
  part?: PaintStep['part']
}): React.JSX.Element | null {
  const box = completePlacement(configuration.placement)
  if (configuration.type === 'slot' || !box) return null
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
  const cutRadius = cutsAtOutline(configuration) ? outlineRadius(configuration, box) : 0
  const caption = (
    <CaptionPreview
      configuration={configuration}
      values={values}
      style={style}
      behind={behindWidget}
      clipId={clipId}
    />
  )
  return (
    <>
      <clipPath id={clipId}>
        <rect {...box} {...cornerRadii(cutRadius, box.width, box.height)} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {part ? (
          <WidgetFrameShape placement={box} configuration={configuration} style={style} part={part} />
        ) : (
          widgetContent({ placement: box, configuration, values, style, behind: behindWidget })
        )}
      </g>
      {part === 'under' ? <CaptionHitArea>{caption}</CaptionHitArea> : caption}
    </>
  )
})

function CaptionHitArea({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <g opacity={0}>{children}</g>
}

function widgetContent({
  placement,
  configuration,
  values,
  style,
  behind
}: {
  placement: Placement
  configuration: FramedWidgetConfiguration
  values: PreviewValues
  style: PreviewStyle
  behind: string
}): React.JSX.Element {
  switch (configuration.type) {
    case 'bar':
      return <BarPreview configuration={configuration} values={values} style={style} />
    case 'arc':
      return <ArcPreview configuration={configuration} values={values} style={style} />
    case 'indicator':
      return <IndicatorPreview configuration={configuration} values={values} style={style} />
    case 'graph':
      return <GraphPreview configuration={configuration} style={style} behind={behind} />
    case 'image':
      return <ImagePreview configuration={configuration} values={values} style={style} />
    case 'track_map':
      return <TrackMapPreview configuration={configuration} values={values} style={style} behind={behind} />
    case 'table':
      return <TablePreview configuration={configuration} values={values} style={style} />
    case 'shape':
      return <WidgetFrameShape placement={placement} configuration={configuration} style={style} />
    case 'text':
      return <TextWidgetPreview configuration={configuration} values={values} style={style} />
  }
}
