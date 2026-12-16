import type { DeviceConfiguration } from '@shared/device'
import { useDraftStore } from '@/features/device/draft/draft-store'

export interface DocumentMark {
  draft: DeviceConfiguration | undefined
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
}

export function markDocument(): DocumentMark {
  const { draft, past, future } = useDraftStore.getState()
  return { draft, past, future }
}

export function restoreDocument(mark: DocumentMark | undefined): void {
  if (!mark) return
  const current = useDraftStore.getState()
  if (current.draft === mark.draft && current.past === mark.past) return
  current.restoreHistory(mark)
}
