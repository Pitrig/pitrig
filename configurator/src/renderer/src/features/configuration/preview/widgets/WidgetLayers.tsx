import { useContext, useId, useMemo } from 'react'

import type { PreviewLayer } from '../canvas-geometry'
import { paintSteps } from '../preview-layers'
import { SAMPLE_PREVIEW_VALUES, createPreviewValues, type PreviewValues } from '../values/preview-values'
import { SampledPreview, StillPreview } from '../values/sampled-preview'
import { LayerClip } from './LayerClip'
import { WidgetBody } from './WidgetBody'

export function WidgetLayers({
  layers,
  values: shown,
  opacity
}: {
  layers: readonly PreviewLayer[]
  values?: PreviewValues
  opacity?: number
}): React.JSX.Element {
  const prefix = useId()
  const placeholders = useMemo(() => createPreviewValues(), [])
  const sampled = useContext(SampledPreview)
  const values = shown ?? (sampled ? SAMPLE_PREVIEW_VALUES : placeholders)
  return (
    <StillPreview.Provider value={!shown}>
      <g opacity={opacity} pointerEvents={shown ? 'none' : undefined}>
        {paintSteps(layers).map(({ key, layer, part }, index) => (
          <g
            key={key}
            transform={
              layer.offsetX || layer.offsetY
                ? `translate(${layer.offsetX} ${layer.offsetY})`
                : undefined
            }
          >
            <LayerClip layer={layer} id={`${prefix}-container-${index}`}>
              <WidgetBody
                configuration={layer.configuration}
                values={values}
                clipId={`${prefix}-widget-${index}`}
                behind={layer.behind}
                ancestors={layer.ancestors}
                part={part}
              />
            </LayerClip>
          </g>
        ))}
      </g>
    </StillPreview.Provider>
  )
}
