import { layersOf } from '@shared/configuration-access'
import { MAXIMUM_SHARED_LAYERS } from '@shared/configuration-schema'
import { addSharedLayer, deleteSharedLayer, useDashboardEditorStore } from '../../dashboard-editor'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { TOOLBAR_GHOST, TOOLBAR_ITEM, TOOLBAR_ITEM_ACTIVE, ToolbarGroup } from './toolbar-parts'
import { t } from '@shared/ui-text'

export function LayerTabs(): React.JSX.Element {
  const configuration = useDraftStore((state) => state.draft)
  const activeLayerIndex = useDashboardEditorStore((state) => state.activeLayerIndex)
  const setActiveLayer = useDashboardEditorStore((state) => state.setActiveLayer)
  const layers = layersOf(configuration)
  const activeLayer = activeLayerIndex === undefined ? undefined : layers[activeLayerIndex]
  return (
    <ToolbarGroup label={t('canvas.layerTabs.sharedLayers')}>
      {layers.map((layer, index) => (
        <div
          key={layer.id ?? index}
          className={`${TOOLBAR_ITEM} ${index === activeLayerIndex ? TOOLBAR_ITEM_ACTIVE : ''}`}
        >
          <button
            type="button"
            aria-pressed={index === activeLayerIndex}
            title={t('canvas.layerTabs.editLayer', { name: layer.id ?? '' })}
            className="max-w-32 self-stretch truncate px-2"
            onClick={() => setActiveLayer(index)}
          >
            {layer.id ?? t('common.sharedLayerNumber', { number: index + 1 })}
          </button>
        </div>
      ))}
      {layers.length < MAXIMUM_SHARED_LAYERS ? (
        <button
          type="button"
          title={t('canvas.layerTabs.addSharedLayer')}
          className={TOOLBAR_GHOST}
          onClick={addSharedLayer}
        >
          +
        </button>
      ) : null}
      {activeLayer ? (
        <button
          type="button"
          title={t('canvas.layerTabs.deleteSharedLayer', {
            name: activeLayer.id ?? t('common.sharedLayerNumber', { number: (activeLayerIndex ?? 0) + 1 })
          })}
          className={TOOLBAR_GHOST}
          onClick={() => {
            if (activeLayerIndex !== undefined) deleteSharedLayer(activeLayerIndex)
          }}
        >
          −
        </button>
      ) : null}
    </ToolbarGroup>
  )
}
