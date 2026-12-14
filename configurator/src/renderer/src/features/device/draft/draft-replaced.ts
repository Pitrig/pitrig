import type { DeviceConfiguration } from '@shared/device'
import { t } from '@shared/ui-text'
import { clearNotice, showNotice, type Notice } from '@/features/notices/notice-store'
import { useDeviceStore } from '../device-store'

export const DRAFT_REPLACED_SOURCE = 'draft-replaced'
export const DRAFT_RESTORED_SOURCE = 'draft-restored'

const watched = new Map<string, DeviceConfiguration | undefined>()
let watching = false

function announceReplacedDraft(replacing: DeviceConfiguration | undefined): void {
  showNoticeWhileDraftStays(
    {
      source: DRAFT_REPLACED_SOURCE,
      kind: 'info',
      title: t('draft.replaced.title'),
      detail: t('draft.replaced.detail'),
      actions: [
        {
          label: t('draft.replaced.bringBack'),
          primary: true,
          run: () => {
            if (useDeviceStore.getState().draft === replacing) useDeviceStore.getState().undo()
          }
        }
      ]
    },
    replacing
  )
}

export function watchDraftChanges(): void {
  if (watching) return
  watching = true
  useDeviceStore.subscribe((state, previous) => {
    for (const [source, draft] of watched) {
      if (state.draft === draft) continue
      watched.delete(source)
      clearNotice(source)
    }
    if (state.replacement && state.replacement !== previous.replacement) {
      announceReplacedDraft(state.replacement.draft)
    }
  })
}

export function showNoticeWhileDraftStays(notice: Notice, draft: DeviceConfiguration | undefined): void {
  watchDraftChanges()
  watched.set(notice.source, draft)
  showNotice(notice)
}
