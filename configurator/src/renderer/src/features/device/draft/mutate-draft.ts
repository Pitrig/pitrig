import type { DeviceConfiguration } from '@shared/device'
import { useDeviceStore } from '../device-store'

export function mutateDraftConfiguration(
  mutation: (configuration: DeviceConfiguration) => boolean | void
): boolean {
  const store = useDeviceStore.getState()
  if (!store.draft) return false
  const next = structuredClone(store.draft)
  if (mutation(next) === false) return false
  store.setDraft(next)
  return true
}
