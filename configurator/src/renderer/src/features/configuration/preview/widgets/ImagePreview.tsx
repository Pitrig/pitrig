import { colorAlpha, cssColor, isSetColor, opaqueColor } from '@shared/color-alpha'
import { useContext, useId } from 'react'
import { type ImageWidgetConfiguration, WIDGET_DEFAULTS } from '@shared/configuration-schema'
import { DEFAULT_IMAGE_FRAME_MS, completePlacement } from '../../dashboard-editor'
import { PreviewImageOverrides, usePreviewAssetStore } from '../preview-assets'
import { type Placement, markupId } from '../canvas-geometry'
import { contentArea } from '../preview-geometry-paint'
import { DEFAULT_BORDER_COLOR, DEFAULT_TEXT_COLOR } from '../preview-theme'
import { type PreviewStyle, type PreviewValues, lvglCenterOffset, normalizeColor } from '../values/preview-values'
import { WidgetFrameShape } from './frame-shape'
import { StillPreview } from '../values/sampled-preview'
import { usePlayedFrame } from '../values/use-played-frame'
import { t } from '@shared/ui-text'

const MASK_COLOR = '#FFFFFF'

export function ImagePreview({
  configuration,
  values,
  style
}: {
  configuration: ImageWidgetConfiguration
  values: PreviewValues
  style: PreviewStyle
}): React.JSX.Element | null {
  const tintId = markupId(useId())
  const overrides = useContext(PreviewImageOverrides)
  const stored = usePreviewAssetStore((state) =>
    configuration.image ? state.images[configuration.image] : undefined
  )
  const bitmap = (configuration.image ? overrides?.[configuration.image] : undefined) ?? stored
  const still = useContext(StillPreview)
  const frames = bitmap?.frameCount ?? 1
  const playing = !still && configuration.sprite_loop === true && !configuration.sprite_frame_source && frames > 1
  const played = usePlayedFrame(playing, frames, configuration.speed_ms ?? DEFAULT_IMAGE_FRAME_MS)
  const placement = completePlacement(configuration.placement)
  if (!placement) return null
  if (!bitmap) return <MissingImage placement={placement} configuration={configuration} style={style} />
  const content = contentArea(placement, configuration.border?.width_px ?? 0, configuration.padding)
  const x = content.x + lvglCenterOffset(content.width, bitmap.width)
  const y = content.y + lvglCenterOffset(content.height, bitmap.height)
  const bound = values.numberFor(configuration.sprite_frame_source)
  const chosen =
    frames > 1
      ? Math.min(frames - 1, Math.max(0, Math.round(bound ?? configuration.sprite_frame ?? 0)))
      : 0
  const frame = playing ? played : chosen
  const mask = bitmap.format === 'alpha8'
  const tint = isSetColor(style.color) ? style.color : mask ? MASK_COLOR : undefined
  const strength = mask ? 255 : (configuration.recolor_opa ?? WIDGET_DEFAULTS.image.recolor_opa)
  const frameClipId = markupId(`${tintId}-frame`)
  return (
    <WidgetFrameShape placement={placement} configuration={configuration} style={style}>
      <clipPath id={frameClipId}>
        <rect x={x} y={y} width={bitmap.width} height={bitmap.height} />
      </clipPath>
      {tint ? (
        <filter id={tintId} colorInterpolationFilters="sRGB">
          <feFlood floodColor={opaqueColor(tint)} floodOpacity={strength / 255} result="tint" />
          <feComposite in="tint" in2="SourceGraphic" operator="atop" />
        </filter>
      ) : null}
      <g clipPath={`url(#${frameClipId})`}>
        <image
          href={bitmap.dataUrl}
          x={x}
          y={y - frame * bitmap.height}
          width={bitmap.width}
          height={bitmap.height * frames}
          filter={tint ? `url(#${tintId})` : undefined}
          opacity={colorAlpha(tint) / 255}
        />
      </g>
    </WidgetFrameShape>
  )
}

function MissingImage({
  placement,
  configuration,
  style
}: {
  placement: Placement
  configuration: ImageWidgetConfiguration
  style: PreviewStyle
}): React.JSX.Element {
  const tint = normalizeColor(style.color)
  return (
    <g>
      <rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        rx={configuration.border?.radius_px ?? 0}
        fill={tint && tint !== 'transparent' ? tint : '#334155'}
        fillOpacity={tint && tint !== 'transparent' ? 0.5 : 0.35}
        stroke={cssColor(style.borderColor ?? DEFAULT_BORDER_COLOR)}
        strokeOpacity={0.6}
        strokeDasharray="4 3"
        strokeWidth={configuration.border?.width_px || 1}
      />
      <text
        x={placement.x + placement.width / 2}
        y={placement.y + placement.height / 2}
        fill={DEFAULT_TEXT_COLOR}
        fontFamily="Arial, sans-serif"
        fontSize={Math.max(8, Math.min(placement.height / 4, 14))}
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {configuration.image || t('canvas.imagePreview.noImage')}
      </text>
    </g>
  )
}
