import { layersOf, screensOf } from '@shared/configuration-access'
import { type DeviceConfiguration } from '@shared/device'
import {
  deleteSharedLayer,
  renameSharedLayer,
  setLayerOffset,
  showLayerOnScreen,
  useDashboardEditorStore
} from '../dashboard-editor'
import { Group } from '@/components/form/Group'
import { GROUP_ICONS } from './icons'
import { CheckboxField, IdField, NumberField } from '@/components/form/fields'
import { Button } from '@/components/ui/button'
import { t } from '@shared/ui-text'

export function SharedLayerEditor({
  configuration
}: {
  configuration: DeviceConfiguration
}): React.JSX.Element | null {
  const index = useDashboardEditorStore((state) => state.activeLayerIndex)
  const layer = index === undefined ? undefined : layersOf(configuration)[index]
  if (index === undefined || !layer) return null
  const entries = layer.screens ?? []
  return (
    <Group id="SharedLayer" title={layer.id ?? t('common.sharedLayerNumber', { number: index + 1 })} icon={GROUP_ICONS.sharedLayer}>
      <IdField
        key={layer.id ?? index}
        label={t('device.infoPage.name')}
        hint={t('inspector.hints.sharedLayer.name')}
        value={layer.id ?? ''}
        onCommit={(name) => renameSharedLayer(index, name)}
      />
      {screensOf(configuration).map((screen, position) => {
        const id = screen.id ?? `screen${position + 1}`
        const entry = entries.find((candidate) => candidate.screen === id)
        return (
          <div key={id} className="border-t py-1">
            <CheckboxField
              label={t('inspector.sharedLayer.showOn', { screen: id })}
              hint={t('inspector.hints.sharedLayer.screens')}
              checked={entry !== undefined}
              onChange={(shown) => showLayerOnScreen(index, id, shown)}
            />
            {entry ? (
              <>
                <NumberField
                  label={t('inspector.sharedLayer.offsetX')}
                  hint={t('inspector.hints.sharedLayer.offset')}
                  value={entry.x ?? 0}
                  step={1}
                  suffix="px"
                  modified={(entry.x ?? 0) !== 0}
                  onReset={() => setLayerOffset(index, id, { x: 0 })}
                  onChange={(x) => setLayerOffset(index, id, { x })}
                />
                <NumberField
                  label={t('inspector.sharedLayer.offsetY')}
                  value={entry.y ?? 0}
                  step={1}
                  suffix="px"
                  modified={(entry.y ?? 0) !== 0}
                  onReset={() => setLayerOffset(index, id, { y: 0 })}
                  onChange={(y) => setLayerOffset(index, id, { y })}
                />
              </>
            ) : null}
          </div>
        )
      })}
      <Button variant="outline" className="w-full" onClick={() => deleteSharedLayer(index)}>
        {t('inspector.sharedLayer.delete')}
      </Button>
    </Group>
  )
}
