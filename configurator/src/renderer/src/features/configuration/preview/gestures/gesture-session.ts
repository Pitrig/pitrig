import type { DeviceConfiguration } from '@shared/device'
import { useDeviceStore } from '@/features/device/device-store'

export interface DocumentMark {
  draft: DeviceConfiguration | undefined
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
}

export function markDocument(): DocumentMark {
  const { draft, past, future } = useDeviceStore.getState()
  return { draft, past, future }
}

export function restoreDocument(mark: DocumentMark | undefined): void {
  if (!mark) return
  const current = useDeviceStore.getState()
  if (current.draft === mark.draft && current.past === mark.past) return
  useDeviceStore.setState({
    draft: mark.draft,
    past: mark.past,
    future: mark.future,
    editRecorded: false
  })
}
