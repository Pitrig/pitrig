import { cssColor, isSetColor } from '@shared/color-alpha'
import { type TextWidgetConfiguration } from '@shared/configuration-schema'
import { composeWidgetText, placeholderBody, transformedBody, withAffixes } from '@shared/value-format'
import { labelText, unitTransform } from '@shared/value-labels'
import type { FieldLabelSet } from '@shared/configuration-schema'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useFontFaceStore } from '@/features/font-library/font-face-store'
import { completePlacement } from '../../dashboard-editor'
import { DEFAULT_TEXT_COLOR } from '../preview-theme'
import { contentArea } from '../preview-geometry-paint'
import { DEFAULT_CAPTION_FONT_SIZE_PX, type PreviewStyle, type PreviewValues, alignmentAnchor, centerOffset, fontMetrics, resolvedFont } from '../values/preview-values'
import { WidgetFrameShape } from './frame-shape'

export function TextWidgetPreview({
  configuration,
  values,
  style
}: {
  configuration: TextWidgetConfiguration
  values: PreviewValues
  style: PreviewStyle
}): React.JSX.Element | null {
  const loadedFamilies = useFontFaceStore((state) => state.loaded)
  const labels = useDraftStore((state) => state.draft?.dashboard?.labels)
  const placement = completePlacement(configuration.placement)
  if (!placement) return null

  const borderWidth = configuration.border?.width_px ?? 0
  const title = configuration.title?.text ?? ''
  const titleFont = resolvedFont(
    configuration.title?.font,
    DEFAULT_CAPTION_FONT_SIZE_PX,
    loadedFamilies
  )
  const valueFont = resolvedFont(configuration.value?.font, 48, loadedFamilies)
  const content = contentArea(placement, borderWidth, configuration.padding)
  const { text: previewValue, unavailable } = composedText(configuration, values, labels)
  const missingColor = configuration.value?.unavailable_color
  const unavailableColor = unavailable && isSetColor(missingColor) ? missingColor : undefined

  const metrics = fontMetrics(previewValue, valueFont)
  const { column, row } = alignmentAnchor(configuration.value?.alignment ?? 'center')
  const valueX =
    column === 'left'
      ? content.x
      : column === 'right'
        ? content.x + content.width - metrics.width
        : content.x + centerOffset(content.width, metrics.width)
  const titleDrop = title ? Math.trunc(fontMetrics(title, titleFont).lineHeight / 4) : 0
  const valueY =
    row === 'top'
      ? content.y
      : row === 'bottom'
        ? content.y + content.height - metrics.lineHeight
        : content.y + centerOffset(content.height, metrics.lineHeight)
  const labelTop = valueY + titleDrop

  return (
    <WidgetFrameShape placement={placement} configuration={configuration} style={style}>
      <text
        className="whitespace-pre"
        x={valueX}
        y={labelTop + metrics.ascent}
        fill={cssColor(unavailableColor ?? style.color ?? DEFAULT_TEXT_COLOR)}
        fontFamily={valueFont.family}
        fontSize={valueFont.sizePx}
        fontWeight={valueFont.weight}
      >
        {previewValue}
      </text>
    </WidgetFrameShape>
  )
}

function composedText(
  configuration: TextWidgetConfiguration,
  values: PreviewValues,
  labels: readonly FieldLabelSet[] | undefined
): { text: string; unavailable: boolean } {
  const sources = configuration.sources ?? []
  let anyAvailable = false
  const parts = sources.map(({ binding, transform }) => {
    const value = values.read(binding)
    if (value.available) anyAvailable = true
    const label = labelText(labels, binding, value)
    if (label !== undefined) return withAffixes(transform, label)
    const shown = unitTransform(transform, values.read)
    const body = transformedBody(shown, value)
    return withAffixes(shown, body ?? placeholderBody(shown))
  })
  const unavailable = !anyAvailable && values.started()
  if (unavailable && configuration.value?.unavailable_text) {
    return { text: configuration.value.unavailable_text, unavailable }
  }
  return { text: composeWidgetText(parts), unavailable }
}
