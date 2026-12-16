import { documentsDiffering } from '@shared/configuration-documents'
import { isUnsaved } from './draft-history'
import { useDraftStore } from './draft-store'

export function hasUnsavedWork(): boolean {
  return isUnsaved(useDraftStore.getState())
}

export function hasUnsavedWorkOutsideDashboard(): boolean {
  const { draft, savedDraft } = useDraftStore.getState()
  if (!hasUnsavedWork()) return false
  if (!savedDraft || draft === savedDraft) return true
  return documentsDiffering(draft, savedDraft).some((id) => id !== 'dashboard')
}
