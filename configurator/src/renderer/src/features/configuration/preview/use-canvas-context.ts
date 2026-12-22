import { useMemo, useRef } from 'react'
import type { DeviceConfiguration, DisplayDescriptor } from '@shared/device'
import { useLiveRevision } from '@/features/telemetry/live-telemetry'
import { absolutePlacements, useDashboardEditorStore } from '../dashboard-editor'
import { resolveGridSize, useSnapStore } from '../editor/snap-store'
import { useHiddenLayers } from './canvas-layer-state'
import type { CanvasContext } from './gestures/canvas-gesture-context'
import { flattenScreen } from './preview-layers'
import { useCanvasSurface } from './shared-layer-preview'
import { useShownPages } from './slot-peek-store'
import { canvasValues } from './values/preview-values'
import { useSampleValuesStore } from './values/sample-values-store'

export function useCanvasContext(
  configuration: DeviceConfiguration,
  display: DisplayDescriptor
): { context: CanvasContext; surface: ReturnType<typeof useCanvasSurface> } {
  const svgRef = useRef<SVGSVGElement>(null)
  const selection = useDashboardEditorStore((state) => state.selection)
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const select = useDashboardEditorStore((state) => state.select)
  const extendSelection = useDashboardEditorStore((state) => state.extendSelection)
  const selectMany = useDashboardEditorStore((state) => state.selectMany)
  const activeScreenIndex = useDashboardEditorStore((state) => state.activeScreenIndex)
  const activeLayerIndex = useDashboardEditorStore((state) => state.activeLayerIndex)
  const slotPage = useShownPages()
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  const activeTool = useDashboardEditorStore((state) => state.activeTool)
  const setActiveTool = useDashboardEditorStore((state) => state.setActiveTool)
  const view = useDashboardEditorStore((state) => state.view)
  const locked = useDashboardEditorStore((state) => state.locked)
  const hidden = useDashboardEditorStore((state) => state.hidden)
  const snap = useSnapStore()
  const revision = useLiveRevision()
  const sampled = useSampleValuesStore((state) => state.enabled)
  const values = useMemo(() => canvasValues(revision, sampled), [revision, sampled])
  const placements = useMemo(() => absolutePlacements(configuration), [configuration])
  const surface = useCanvasSurface(configuration, activeScreenIndex, activeLayerIndex, slotPage)
  const { surface: screen, background } = surface
  const layers = useMemo(
    () => flattenScreen(screen, slotPage, background),
    [screen, slotPage, background]
  )
  const effectiveHidden = useHiddenLayers(layers, hidden)
  const context: CanvasContext = {
    svgRef,
    configuration,
    display,
    layers,
    slotPage,
    values,
    placements,
    gridSize: resolveGridSize(snap, display),
    snap,
    view,
    drillIn,
    locked,
    hidden: effectiveHidden,
    selection,
    selectedIds,
    select,
    extendSelection,
    selectMany,
    activeTool,
    setActiveTool
  }
  return { context, surface }
}
