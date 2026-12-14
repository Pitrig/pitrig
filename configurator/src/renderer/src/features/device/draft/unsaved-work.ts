import { documentsDiffering } from '@shared/configuration-documents'
import { isUnsaved } from './draft-history'
import { useDeviceStore } from '../device-store'

export function hasUnsavedWork(): boolean {
  return isUnsaved(useDeviceStore.getState())
}

export function hasUnsavedWorkOutsideDashboard(): boolean {
  const { draft, savedDraft } = useDeviceStore.getState()
  if (!hasUnsavedWork()) return false
  if (!savedDraft || draft === savedDraft) return true
  return documentsDiffering(draft, savedDraft).some((id) => id !== 'dashboard')
}
