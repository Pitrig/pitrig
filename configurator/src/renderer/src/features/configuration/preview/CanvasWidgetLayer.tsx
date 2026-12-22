import { memo } from 'react'

import { completePlacement, useDashboardEditorStore } from '../dashboard-editor'
import {
  containerClipId,
  widgetClipId,
  type PreviewLayer
} from './canvas-geometry'
import { useOpenedSlot } from './canvas-layer-state'
import { paintSteps, type PaintStep } from './preview-layers'
import type { CanvasContext } from './gestures/canvas-gesture-context'
import type { CanvasPress } from './gestures/use-canvas-press'
import type { OpenCanvasMenu } from './use-canvas-menu'
import type { PreviewValues } from './values/preview-values'
import { HitArea } from './CanvasOverlays'
import { isMacPlatform } from './platform-keys'
import { LayerClip } from './widgets/LayerClip'
import { WidgetBody } from './widgets/WidgetBody'

export function CanvasWidgetLayers({
  context,
  press,
  gestureIdle,
  openMenu
}: {
  context: CanvasContext
  press: CanvasPress
  gestureIdle: (event: React.PointerEvent) => boolean
  openMenu: OpenCanvasMenu
}): React.JSX.Element {
  const { configuration, layers, slotPage, values, drillIn, hidden } = context
  const { isolated, opened } = useOpenedSlot(configuration, drillIn, slotPage)
  return (
    <>
      {paintSteps(layers).map(({ key, layer, part }, stepIndex) => {
        const id = layer.configuration.id
        if (id && hidden[id]) return null
        return (
          <CanvasWidgetLayer
            key={key}
            layer={layer}
            part={part}
            stepIndex={stepIndex}
            values={values}
            behind={layer.behind}
            dimmed={isolated !== undefined && id !== isolated && !opened.has(id ?? '')}
            gestureIdle={gestureIdle}
            pressAt={press.pressAt}
            openMenu={openMenu}
            beginMove={press.beginMove}
          />
        )
      })}
    </>
  )
}

const CanvasWidgetLayer = memo(function CanvasWidgetLayer({
  layer,
  part,
  stepIndex,
  values,
  behind,
  dimmed,
  gestureIdle,
  pressAt,
  openMenu,
  beginMove
}: {
  layer: PreviewLayer
  part: PaintStep['part']
  stepIndex: number
  values: PreviewValues
  behind: string
  dimmed: boolean
  gestureIdle: (event: React.PointerEvent) => boolean
  pressAt: CanvasPress['pressAt']
  openMenu: OpenCanvasMenu
  beginMove: CanvasPress['beginMove']
}): React.JSX.Element | null {
  const locked = useDashboardEditorStore((state) => state.locked)
  const activeTool = useDashboardEditorStore((state) => state.activeTool)
  const id = layer.configuration.id
  return (
    <g
      data-layer={id}
      opacity={dimmed ? 0.25 : undefined}
      pointerEvents={dimmed || part === 'over' || (id && locked[id]) ? 'none' : undefined}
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
        if (id && gestureIdle(event)) beginMove(event, id)
      }}
    >
      <LayerClip layer={layer} id={containerClipId(stepIndex)}>
        <WidgetBody
          configuration={layer.configuration}
          values={values}
          clipId={widgetClipId(stepIndex)}
          behind={behind}
          ancestors={layer.ancestors}
          part={part}
        />
      </LayerClip>
      {part === 'over' || (id && locked[id]) || activeTool !== 'select' ? null : (
        <HitArea placement={completePlacement(layer.configuration.placement)} />
      )}
    </g>
  )
})
