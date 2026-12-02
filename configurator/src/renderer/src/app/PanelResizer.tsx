import { useEffect, useRef } from 'react'

import {
  DEFAULT_INSPECTOR_WIDTH_PX,
  MAXIMUM_INSPECTOR_WIDTH_PX,
  MAXIMUM_LAYERS_HEIGHT_PX,
  MINIMUM_INSPECTOR_WIDTH_PX,
  MINIMUM_LAYERS_HEIGHT_PX,
  useEditorPanelStore
} from '@/features/configuration/editor/panel-store'
import { t } from '@shared/ui-text'

type DragStart = (event: React.PointerEvent<HTMLDivElement>, onDelta: (delta: number) => void) => void

function useDrag(axis: 'x' | 'y'): DragStart {
  const stop = useRef<(() => void) | undefined>(undefined)

  useEffect(() => () => stop.current?.(), [])

  return (event, onDelta) => {
    if (stop.current) return
    event.preventDefault()
    const element = event.currentTarget
    const pointerId = event.pointerId
    const start = axis === 'x' ? event.clientX : event.clientY
    const previousSelect = document.body.style.userSelect
    const release = (): void => {
      stop.current = undefined
      document.body.style.userSelect = previousSelect
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', release)
      element.removeEventListener('pointercancel', release)
      element.removeEventListener('lostpointercapture', release)
      if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId)
    }
    const move = (moved: PointerEvent): void => {
      if (moved.pointerId !== pointerId) return
      if (moved.buttons === 0) return release()
      onDelta((axis === 'x' ? moved.clientX : moved.clientY) - start)
    }
    document.body.style.userSelect = 'none'
    stop.current = release
    element.setPointerCapture(pointerId)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', release)
    element.addEventListener('pointercancel', release)
    element.addEventListener('lostpointercapture', release)
  }
}

const KEYBOARD_STEP_PX = 16

const GRIP_COLOUR = 'bg-border group-hover:bg-sky-500 group-focus-visible:bg-sky-500'

function arrowStep(event: React.KeyboardEvent, shrink: string, grow: string): number {
  if (event.key === shrink) return -KEYBOARD_STEP_PX
  return event.key === grow ? KEYBOARD_STEP_PX : 0
}

export function ColumnResizer(): React.JSX.Element {
  const width = useEditorPanelStore((state) => state.inspectorWidth)
  const setInspectorWidth = useEditorPanelStore((state) => state.setInspectorWidth)
  const drag = useDrag('x')
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-valuenow={width}
      aria-valuemin={MINIMUM_INSPECTOR_WIDTH_PX}
      aria-valuemax={MAXIMUM_INSPECTOR_WIDTH_PX}
      aria-label={t('app.panelResizer.resizeThePropertyPanel')}
      title={t('app.panelResizer.dragOrUseArrowKeys')}
      className="group relative w-2 flex-none cursor-col-resize outline-none"
      onPointerDown={(event) => {
        const start = useEditorPanelStore.getState().inspectorWidth
        drag(event, (delta) => setInspectorWidth(start - delta))
      }}
      onDoubleClick={() => setInspectorWidth(DEFAULT_INSPECTOR_WIDTH_PX)}
      onKeyDown={(event) => {
        const step = arrowStep(event, 'ArrowRight', 'ArrowLeft')
        if (step === 0) return
        event.preventDefault()
        setInspectorWidth(width + step)
      }}
    >
      <span
        aria-hidden
        className={`absolute left-1/2 top-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full ${GRIP_COLOUR}`}
      />
    </div>
  )
}

export function RowResizer(): React.JSX.Element {
  const height = useEditorPanelStore((state) => state.layersHeight)
  const setLayersHeight = useEditorPanelStore((state) => state.setLayersHeight)
  const resetLayersHeight = useEditorPanelStore((state) => state.resetLayersHeight)
  const drag = useDrag('y')
  const currentHeight = (element: HTMLElement): number =>
    useEditorPanelStore.getState().layersHeight ||
    (element.previousElementSibling as HTMLElement | null)?.offsetHeight ||
    MINIMUM_LAYERS_HEIGHT_PX
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-valuenow={height || undefined}
      aria-valuemin={MINIMUM_LAYERS_HEIGHT_PX}
      aria-valuemax={MAXIMUM_LAYERS_HEIGHT_PX}
      aria-label={t('app.panelResizer.resizeTheLayerList')}
      title={t('app.panelResizer.dragOrUseArrowKeys')}
      className="group relative -my-1 h-2 flex-none cursor-row-resize outline-none"
      onPointerDown={(event) => {
        const start = currentHeight(event.currentTarget)
        drag(event, (delta) => setLayersHeight(start + delta))
      }}
      onDoubleClick={resetLayersHeight}
      onKeyDown={(event) => {
        const step = arrowStep(event, 'ArrowUp', 'ArrowDown')
        if (step === 0) return
        event.preventDefault()
        setLayersHeight(currentHeight(event.currentTarget) + step)
      }}
    >
      <span
        aria-hidden
        className={`absolute left-1/2 top-1/2 h-1 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full ${GRIP_COLOUR}`}
      />
    </div>
  )
}
