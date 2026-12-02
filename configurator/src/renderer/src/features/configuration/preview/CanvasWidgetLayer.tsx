import { memo } from 'react'

import type { DeviceConfiguration } from '@shared/device'
import {
  type WidgetSelection,
  completePlacement,
  selectionTarget,
  useDashboardEditorStore
} from '../dashboard-editor'
import {
  containerClipId,
  widgetClipId,
  type InteractionMode,
  type Placement,
  type PreviewLayer
} from './canvas-geometry'
import type { PreviewValues } from './preview-values'
import { HitArea } from './CanvasOverlays'
import { isMacPlatform } from './platform-keys'
import { WidgetBody } from './WidgetBody'

export const CanvasWidgetLayer = memo(function CanvasWidgetLayer({
  layer,
  layerIndex,
  configuration,
  placements,
  values,
  behind,
  dimmed,
  gestureIdle,
  openMenu,
  beginMove
}: {
  layer: PreviewLayer
  layerIndex: number
  configuration: DeviceConfiguration
  placements: Map<string, Placement>
  values: PreviewValues
  behind: string
  dimmed: boolean
  gestureIdle: (event: React.PointerEvent) => boolean
  openMenu: (event: React.MouseEvent, widgetId?: string) => void
  beginMove: (
    event: React.PointerEvent<SVGElement>,
    target: WidgetSelection,
    mode: InteractionMode,
    placement: Placement
  ) => void
}): React.JSX.Element | null {
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  const locked = useDashboardEditorStore((state) => state.locked)
  const activeTool = useDashboardEditorStore((state) => state.activeTool)
  const id = layer.configuration.id
  const clip = layer.clip
    ? {
        ...layer.clip,
        x: layer.clip.x - layer.offsetX,
        y: layer.clip.y - layer.offsetY
      }
    : undefined
  return (
    <g
      data-layer={id}
      opacity={dimmed ? 0.25 : undefined}
      pointerEvents={dimmed || (id && locked[id]) ? 'none' : undefined}
      transform={
        layer.offsetX || layer.offsetY
          ? `translate(${layer.offsetX} ${layer.offsetY})`
          : undefined
      }
      onContextMenu={(event) => {
        if (!id) return
        const target = selectionTarget(configuration, id, {
          entered: drillIn,
          deep: event.metaKey || (event.ctrlKey && !isMacPlatform()),
          blocked: (candidate) => Boolean(locked[candidate])
        })
        if (target) openMenu(event, target)
      }}
      onPointerDown={(event) => {
        if (!id) return
        if (!gestureIdle(event)) return
        const target = selectionTarget(configuration, id, {
          entered: drillIn,
          deep: event.metaKey || event.ctrlKey,
          blocked: (candidate) => Boolean(locked[candidate])
        })
        const placement = target ? placements.get(target) : undefined
        if (!target || !placement) return
        beginMove(event, { type: 'widget', id: target }, 'move', placement)
      }}
    >
      {clip ? (
        <clipPath id={containerClipId(layerIndex)}>
          <rect {...clip} />
        </clipPath>
      ) : null}
      <g clipPath={clip ? `url(#${containerClipId(layerIndex)})` : undefined}>
        <WidgetBody
          configuration={layer.configuration}
          values={values}
          clipId={widgetClipId(layerIndex)}
          behind={behind}
          ancestors={layer.ancestors}
        />
      </g>
      {(id && locked[id]) || activeTool !== 'select' ? null : (
        <HitArea placement={completePlacement(layer.configuration.placement)} />
      )}
    </g>
  )
})
