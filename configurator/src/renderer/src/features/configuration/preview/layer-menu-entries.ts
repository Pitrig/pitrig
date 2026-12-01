import { layersOf, screensOf } from '@shared/configuration-access'
import { type DeviceConfiguration } from '@shared/device'
import { moveWidgetsToSurface, useDashboardEditorStore } from '../dashboard-editor'
import { t } from '@shared/ui-text'
import type { MenuEntry } from './menu-entries'

export function surfaceMoveEntries(
  configuration: DeviceConfiguration | undefined,
  ids: readonly string[]
): MenuEntry[] {
  const { activeLayerIndex, activeScreenIndex } = useDashboardEditorStore.getState()
  if (activeLayerIndex !== undefined) {
    const screen = screensOf(configuration)[activeScreenIndex]
    return [
      {
        kind: 'item',
        label: t('canvas.layerMenu.moveToScreen', { screen: screen?.id ?? '' }),
        disabled: screen === undefined,
        run: () => void moveWidgetsToSurface(ids, undefined)
      }
    ]
  }
  const layers = layersOf(configuration)
  if (layers.length === 0) return []
  return [
    {
      kind: 'submenu',
      label: t('canvas.layerMenu.moveToSharedLayer'),
      items: layers.map((layer, index) => ({
        kind: 'item' as const,
        label: layer.id ?? t('common.sharedLayerNumber', { number: index + 1 }),
        run: () => void moveWidgetsToSurface(ids, index)
      }))
    }
  ]
}
