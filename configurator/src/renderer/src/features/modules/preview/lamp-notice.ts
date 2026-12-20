import { clearNotice, showNotice } from '@/features/notices/notice-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { layerName } from '../layers/layer-name'

const NAME_LIMIT = 24
export const LAMP_NOTICE = 'lamps'

function layersLabel(device: HardwareDeviceConfiguration, picked: readonly number[]): string {
  const first = picked[0]
  if (picked.length !== 1 || first === undefined) {
    return t('modules.lamps.layersCount', { count: picked.length })
  }
  const name = layerName((device.effects ?? [])[first] ?? {}, first)
  const short = name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT - 1)}…` : name
  return t('modules.lamps.layerName', { name: short })
}

export function announceLamps(
  device: HardwareDeviceConfiguration,
  picked: readonly number[],
  lamps: readonly number[],
  adding: boolean
): void {
  const first = lamps[0]
  if (first === undefined) return
  const layers = layersLabel(device, picked)
  const count = lamps.length
  const title =
    count === 1
      ? adding
        ? t('modules.lamps.added', { lamp: first + 1, layers })
        : t('modules.lamps.removed', { lamp: first + 1, layers })
      : adding
        ? t('modules.lamps.addedMany', { count, layers })
        : t('modules.lamps.removedMany', { count, layers })
  showNotice({
    source: LAMP_NOTICE,
    kind: 'info',
    title,
    actions: [
      {
        label: t('modules.lamps.undo'),
        run: () => {
          useDraftStore.getState().undo()
          clearNotice(LAMP_NOTICE)
        }
      }
    ]
  })
}
