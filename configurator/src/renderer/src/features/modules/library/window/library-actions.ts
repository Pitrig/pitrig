import {
  MAXIMUM_LED_EFFECTS,
  MAXIMUM_LED_SPRITES,
  type HardwareDeviceConfiguration
} from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { showNoticeWhileDraftStays } from '@/features/device/draft/draft-replaced'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { clearNotice, showNotice } from '@/features/notices/notice-store'
import { useModulesStore } from '../../modules-store'
import { LAMP_NOTICE } from '../../preview/lamp-notice'
import {
  changeLayers,
  flagsUnder,
  refusedChange,
  type LayerChange,
  type LayerRefusal
} from '../device-layers'
import { seenFromGroup } from '../group-view'
import { withoutPieces } from '../layer-pieces'
import type { LayerParts } from '../library-types'
import { lampsOfPlace } from '../place/item-fit'
import type { LampTarget } from '../place/lamp-target'
import { barsUnder, gearsUnder } from '../rev-bar/bar-groups'

export interface Outcome {
  refused?: LayerRefusal
  replaces: boolean
}

export function refusalText(refusal: LayerRefusal): string {
  if (refusal === 'layers') {
    return t('modules.library.window.tooManyLayers', { most: MAXIMUM_LED_EFFECTS })
  }
  if (refusal === 'pictures') {
    return t('modules.library.window.tooManyPictures', { most: MAXIMUM_LED_SPRITES })
  }
  return t('modules.library.window.tooLarge')
}

export function addition(
  device: HardwareDeviceConfiguration,
  added: LayerParts,
  target: LampTarget
): LayerChange {
  const { group } = target
  const held = seenFromGroup(device, group)
  const lamps = lampsOfPlace(device, target)
  const same = [flagsUnder, barsUnder, gearsUnder].flatMap((under) => under(held, added, lamps))
  return { added, group, ...withoutPieces(device, same) }
}

export function replacedBy({ removed = [], replaced }: LayerChange): number {
  return removed.length + (replaced?.size ?? 0)
}

export function outcomeOf(
  device: HardwareDeviceConfiguration,
  added: LayerParts,
  target: LampTarget
): Outcome {
  const change = addition(device, added, target)
  return { refused: refusedChange(device, change), replaces: replacedBy(change) > 0 }
}

export function changeDevice(output: number, change: LayerChange): LayerRefusal | undefined {
  const { refusal, first } = changeLayers(output, change)
  if (refusal) return refusal
  const store = useModulesStore.getState()
  store.clearPreview(output)
  store.selectEffect(first)
  return undefined
}

export function undoLayers(): void {
  useDraftStore.getState().undo()
  const store = useModulesStore.getState()
  store.clearPreview(store.output)
  store.selectEffect(-1)
}

export function announceChange(title: string): void {
  showNoticeWhileDraftStays(
    {
      source: LAMP_NOTICE,
      kind: 'info',
      title,
      actions: [
        {
          label: t('modules.lamps.undo'),
          run: () => {
            undoLayers()
            clearNotice(LAMP_NOTICE)
          }
        }
      ]
    },
    useDraftStore.getState().draft
  )
}

export function announceRefusal(refusal: LayerRefusal): void {
  showNotice({ source: LAMP_NOTICE, kind: 'error', title: refusalText(refusal) })
}
