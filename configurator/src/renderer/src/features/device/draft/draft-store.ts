import { create } from 'zustand'

import { layersOf, screensOf, withWidgetIds } from '@shared/configuration-access'
import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import { documentOf, documentsDiffering, mergeDocument } from '@shared/configuration-documents'
import type { DeviceConfiguration, DeviceSession } from '@shared/device'
import { useDashboardEditorStore } from '@/features/configuration/editor/store'
import { useTemplateSettingsStore } from '@/features/configuration/editor/template-settings'
import {
  isUnsaved,
  newModulesOrigin,
  replaceDraft,
  stepHistory,
  withoutDraft,
  withPast
} from './draft-history'

export interface DraftStoreState {
  activeConfiguration?: DeviceConfiguration
  lastActiveConfiguration?: DeviceConfiguration
  runningConfiguration?: DeviceConfiguration
  draft?: DeviceConfiguration
  savedDraft?: DeviceConfiguration
  savedBoard?: DeviceConfiguration
  replacement?: { draft?: DeviceConfiguration }
  hasLocalDraft: boolean
  draftFileName?: string
  modulesOrigin: symbol
  rebootRequired: boolean
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
  editDepth: number
  editRecorded: boolean
}

interface DraftStore extends DraftStoreState {
  setDraft: (configuration: DeviceConfiguration) => void
  replaceLocalDraft: (
    configuration: DeviceConfiguration,
    fileName?: string,
    options?: { unsaved?: boolean }
  ) => void
  reloadDraft: (session: DeviceSession) => void
  discardDraft: (session: DeviceSession | undefined) => void
  markConfigurationSaved: (
    configuration: DeviceConfiguration,
    applied: boolean,
    documents: readonly ConfigurationDocumentId[]
  ) => void
  markConfigurationReset: (configuration: DeviceConfiguration) => void
  markDraftWritten: (written: DeviceConfiguration, fileName?: string) => void
  markLiveApplied: (
    configuration: DeviceConfiguration,
    documents?: readonly ConfigurationDocumentId[]
  ) => void
  markRunningUnknown: () => void
  beginEdit: () => void
  endEdit: () => void
  undo: () => void
  redo: () => void
  restoreHistory: (restored: RestoredHistory) => void
}

interface RestoredHistory {
  draft: DeviceConfiguration | undefined
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
  local?: boolean
}

export function adopt(configuration: DeviceConfiguration): DeviceConfiguration {
  return withWidgetIds(configuration)
}

export const useDraftStore = create<DraftStore>((set, get) => ({
  hasLocalDraft: false,
  modulesOrigin: newModulesOrigin(),
  rebootRequired: false,
  past: [],
  future: [],
  editDepth: 0,
  editRecorded: false,
  setDraft: (draft) =>
    set((current) => ({
      draft,
      hasLocalDraft: true,
      ...recordHistory(current)
    })),
  replaceLocalDraft: (configuration, draftFileName, options) => {
    const draft = adopt(configuration)
    const replaced = replaceDraft(get(), {
      draft,
      draftFileName,
      savedDraft: options?.unsaved ? undefined : draft
    })
    set({ ...replaced.change, ...(replaced.lostWork ? { replacement: { draft } } : {}) })
  },
  reloadDraft: (session) => {
    const draft = adopt(session.configuration)
    const current = get()
    const replaced = replaceDraft(current, {
      draft,
      savedDraft: draft,
      savedBoard: session.configuration
    })
    set({
      ...replaced.change,
      ...(replaced.lostWork ? { replacement: { draft } } : {}),
      activeConfiguration: session.configuration,
      rebootRequired: current.rebootRequired || (session.fontAssets?.rebootRequired ?? false)
    })
  },
  discardDraft: (session) => {
    if (session && session.newerDocuments.length === 0) {
      get().reloadDraft(session)
      return
    }
    const lostWork = isUnsaved(get())
    const change = withoutDraft(get())
    if (!change) return
    set({ ...change, ...(lostWork ? { replacement: {} } : {}) })
  },
  markConfigurationSaved: (configuration, applied, documents) =>
    set((current) => {
      const held = (base: DeviceConfiguration | undefined): DeviceConfiguration =>
        documents.reduce(
          (merged, id) => mergeDocument(merged, id, documentOf(configuration, id)),
          base ?? configuration
        )
      const activeConfiguration = held(current.activeConfiguration)
      const stored =
        current.draft && documentsDiffering(current.draft, activeConfiguration).length === 0
          ? current.draft
          : undefined
      const inFile = stored === current.savedDraft && current.savedBoard === undefined
      return {
        activeConfiguration,
        ...(stored
          ? { savedDraft: stored, savedBoard: inFile ? undefined : activeConfiguration }
          : {}),
        runningConfiguration: applied
          ? held(current.runningConfiguration)
          : current.runningConfiguration,
        rebootRequired: false
      }
    }),
  markConfigurationReset: (configuration) =>
    set({ activeConfiguration: configuration, rebootRequired: true }),
  markDraftWritten: (written, draftFileName) =>
    set({ draftFileName, savedDraft: written, savedBoard: undefined }),
  markLiveApplied: (configuration, documents) =>
    set((current) => {
      const base = current.runningConfiguration
      if (!documents || !base) return { runningConfiguration: configuration }
      return {
        runningConfiguration: documents.reduce(
          (merged, id) => mergeDocument(merged, id, documentOf(configuration, id)),
          base
        )
      }
    }),
  markRunningUnknown: () => set({ runningConfiguration: undefined }),
  beginEdit: () =>
    set((current) => ({ editDepth: current.editDepth + 1, editRecorded: false })),
  endEdit: () => set((current) => ({ editDepth: Math.max(0, current.editDepth - 1) })),
  undo: () => {
    const step = stepHistory(get(), 'undo')
    if (step) takeStep(step)
  },
  redo: () => {
    const step = stepHistory(get(), 'redo')
    if (step) takeStep(step)
  },
  restoreHistory: ({ draft, past, future, local }) =>
    set({
      draft,
      ...(local ? { hasLocalDraft: true } : {}),
      past,
      future,
      ...(local ? { editDepth: 0 } : {}),
      editRecorded: false
    })
}))

function takeStep({ change, settings }: NonNullable<ReturnType<typeof stepHistory>>): void {
  useDraftStore.setState({ ...change, editRecorded: false })
  useDashboardEditorStore
    .getState()
    .keepSurfaceWithin(screensOf(change.draft).length, layersOf(change.draft).length)
  if (settings) useTemplateSettingsStore.getState().restore(settings)
}

function recordHistory(current: DraftStoreState): Partial<DraftStoreState> {
  const grouped = current.editDepth > 0 && current.editRecorded
  if (current.draft === undefined || grouped) return {}
  return {
    past: withPast(current.past, current.draft),
    future: [],
    editRecorded: true
  }
}
