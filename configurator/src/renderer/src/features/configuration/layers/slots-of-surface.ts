import { type WidgetSurface, screenWidgetsOf } from '@shared/configuration-access'
import type { SlotWidgetConfiguration } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { useDashboardEditorStore } from '../dashboard-editor'
import { surfaceAt } from '../editor/document'

export function slotsOf(
  surface: WidgetSurface | undefined
): SlotWidgetConfiguration[] {
  return screenWidgetsOf(surface).filter(
    (widget): widget is SlotWidgetConfiguration => widget.type === 'slot'
  )
}

export function useActiveSurface(
  configuration: DeviceConfiguration | undefined
): WidgetSurface | undefined {
  const screenIndex = useDashboardEditorStore((state) => state.activeScreenIndex)
  const layerIndex = useDashboardEditorStore((state) => state.activeLayerIndex)
  return surfaceAt(configuration, screenIndex, layerIndex)
}
