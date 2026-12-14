import { memo } from 'react'

import { completePlacement, useDashboardEditorStore } from '../dashboard-editor'
import {
  containerClipId,
  widgetClipId,
  type Placement,
  type PreviewLayer
} from './canvas-geometry'
import type { Press } from './gestures/canvas-gesture-context'
import type { PreviewValues } from './values/preview-values'
import { HitArea } from './CanvasOverlays'
import { isMacPlatform } from './platform-keys'
import { WidgetBody } from './widgets/WidgetBody'

export const CanvasWidgetLayer = memo(function CanvasWidgetLayer({
  layer,
  layerIndex,
  placements,
  values,
  behind,
  dimmed,
  gestureIdle,
  pressAt,
  openMenu,
  beginMove
}: {
  layer: PreviewLayer
  layerIndex: number
  placements: Map<string, Placement>
  values: PreviewValues
  behind: string
  dimmed: boolean
  gestureIdle: (event: React.PointerEvent) => boolean
  pressAt: (event: React.MouseEvent, id: string, deep: boolean) => Press | undefined
  openMenu: (event: React.MouseEvent, widgetId?: string) => void
  beginMove: (event: React.PointerEvent<SVGElement>, press: Press, placement: Placement) => void
}): React.JSX.Element | null {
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
        const press = pressAt(event, id, event.metaKey || (event.ctrlKey && !isMacPlatform()))
        if (press) openMenu(event, press.widget)
      }}
      onPointerDown={(event) => {
        if (!id) return
        if (!gestureIdle(event)) return
        const press = pressAt(event, id, event.metaKey || event.ctrlKey)
        const placement = press ? placements.get(press.widget) : undefined
        if (press && placement) beginMove(event, press, placement)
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
