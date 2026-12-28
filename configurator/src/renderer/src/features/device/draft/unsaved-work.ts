import { documentsDiffering } from '@shared/configuration-documents'
import { baseOf, settingsUnsaved } from '@/features/configuration/editor/template-settings'
import { isUnsaved } from './draft-history'
import { compare } from './draft-inspection'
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

export function hasWorkToKeep(): boolean {
  const state = useDraftStore.getState()
  const onBoard = state.activeConfiguration ?? state.lastActiveConfiguration
  if (!onBoard) return isUnsaved(state)
  const document = state.hasLocalDraft ? baseOf(state.draft) : undefined
  return document !== undefined && (settingsUnsaved() || compare(document, onBoard).length > 0)
}
