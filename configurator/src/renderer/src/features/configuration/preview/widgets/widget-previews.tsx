import { cssColor } from '@shared/color-alpha'
import { transformedBody } from '@shared/value-format'
import { useFontFaceStore } from '@/features/font-library/font-face-store'
import { completePlacement } from '../../dashboard-editor'
import { laidOver } from '../preview-geometry-paint'
import { DEFAULT_TEXT_COLOR } from '../preview-theme'
import type { FramedWidgetConfiguration } from '@shared/configuration-access'
import { DEFAULT_CAPTION_FONT_SIZE_PX, type PreviewStyle, type PreviewValues, captionGeometry, fontMetrics, resolvedFont } from '../values/preview-values'

export function CaptionPreview({
  configuration,
  values,
  style,
  behind,
  clipId
}: {
  configuration: FramedWidgetConfiguration
  values: PreviewValues
  style: PreviewStyle
  behind: string
  clipId: string
}): React.JSX.Element | null {
  const loadedFamilies = useFontFaceStore((state) => state.loaded)
  const placement = completePlacement(configuration.placement)
  const authored = configuration.title?.text
  if (!placement || !authored) return null
  const title = captionText(configuration, authored, values)
  const font = resolvedFont(configuration.title?.font, DEFAULT_CAPTION_FONT_SIZE_PX, loadedFamilies)
  const metrics = fontMetrics(title, font)
  const borderWidth = configuration.border?.width_px ?? 0
  const inset = configuration.background_inset_px ?? 0
  const maskFill = inset === 0 ? laidOver(style.backgroundColor, behind) : behind
  const geometry = captionGeometry(
    placement,
    {
      alignment: configuration.title?.alignment ?? 'top_center',
      offsetX: configuration.title?.offset_x_px ?? 0,
      offsetY: configuration.title?.offset_y_px ?? 0,
      borderGap: configuration.title?.border_gap ?? true,
      pad: configuration.title?.gap_padding_px ?? 4
    },
    metrics,
    borderWidth
  )
  return (
    <g>
      {geometry.gap ? (
        <rect
          x={geometry.gap.x}
          y={geometry.gap.y}
          width={geometry.gap.width}
          height={geometry.gap.height}
          fill={maskFill}
          clipPath={`url(#${clipId})`}
        />
      ) : null}
      <text
        className="whitespace-pre"
        x={geometry.x}
        y={geometry.y + metrics.ascent}
        fill={cssColor(style.titleColor ?? configuration.title?.color ?? DEFAULT_TEXT_COLOR)}
        fontFamily={font.family}
        fontSize={font.sizePx}
        fontWeight={font.weight}
      >
        {title}
      </text>
    </g>
  )
}

function captionText(
  configuration: FramedWidgetConfiguration,
  authored: string,
  values: PreviewValues
): string {
  const binding = configuration.title?.source?.binding
  if (binding === undefined) return authored
  const body = transformedBody(undefined, values.read(binding))
  return body === undefined || body.length === 0 ? authored : body
}
