import { create } from 'zustand'

import { configurationsEqual, withWidgetIds } from '@shared/configuration-access'
import { CONFIGURATION_DOCUMENT_IDS } from '@shared/configuration-schema'
import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import { documentOf, documentsDiffering, mergeDocument } from '@shared/configuration-documents'
import { useTemplateSettingsStore } from '@/features/configuration/editor/template-settings'
import { adoptedDraft, isUnsaved, replaceDraft, stepHistory, withoutDraft } from './draft/draft-history'
import type {
  DeviceActivity,
  DeviceConfiguration,
  DeviceConnection,
  DeviceError,
  DeviceInfo,
  DeviceScanProgress,
  DeviceSession,
  DeviceState,
  DeviceStatus,
  PitrigBoardId
} from '@shared/device'

const MAXIMUM_HISTORY_ENTRIES = 100

interface DeviceStore {
  status: DeviceStatus
  session?: DeviceSession
  heldSession?: DeviceSession
  connection?: DeviceConnection
  scan?: DeviceScanProgress
  error?: DeviceError
  activity?: DeviceActivity
  connectionRevision: number
  activeConfiguration?: DeviceConfiguration
  runningConfiguration?: DeviceConfiguration
  draft?: DeviceConfiguration
  savedDraft?: DeviceConfiguration
  savedBoard?: DeviceConfiguration
  replacement?: { draft?: DeviceConfiguration }
  hasLocalDraft: boolean
  draftFileName?: string
  offlineBoard?: PitrigBoardId
  setOfflineBoard: (board?: PitrigBoardId) => void
  rebootRequired: boolean
  past: DeviceConfiguration[]
  future: DeviceConfiguration[]
  editDepth: number
  editRecorded: boolean
  applyDeviceState: (state: DeviceState) => void
  setDraft: (configuration: DeviceConfiguration) => void
  replaceLocalDraft: (
    configuration: DeviceConfiguration,
    fileName?: string,
    options?: { unsaved?: boolean }
  ) => void
  reloadDraft: (session: DeviceSession) => void
  discardDraft: () => void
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

function sameGenerations(left: DeviceInfo, right: DeviceInfo): boolean {
  return CONFIGURATION_DOCUMENT_IDS.every(
    (id) => left.documents[id].generation === right.documents[id].generation
  )
}

export function boardReturns(activity: DeviceActivity | undefined): boolean {
  return activity === 'save' || activity === 'restart' || activity === 'update'
}

function adopt(configuration: DeviceConfiguration): DeviceConfiguration {
  return withWidgetIds(configuration)
}

export const useDeviceStore = create<DeviceStore>((set, get) => ({
  status: 'disconnected',
  connectionRevision: 0,
  hasLocalDraft: false,
  rebootRequired: false,
  past: [],
  future: [],
  editDepth: 0,
  editRecorded: false,
  applyDeviceState: (state) =>
    set((current) => {
      const link = {
        connection: state.connection,
        scan: state.scan,
        error: state.error,
        activity: state.activity
      }
      if (state.status !== 'connected' || !state.session) {
        return {
          ...link,
          status: state.status,
          session: undefined,
          heldSession: boardReturns(state.activity)
            ? (current.session ?? current.heldSession)
            : undefined,
          activeConfiguration: undefined,
          runningConfiguration: undefined,
          rebootRequired: false
        }
      }

      const activeConfiguration = state.session.configuration
      const sameActiveConfiguration =
        current.status === 'connected' &&
        current.session?.info.boardId === state.session.info.boardId &&
        sameGenerations(current.session.info, state.session.info) &&
        configurationsEqual(current.activeConfiguration, activeConfiguration)

      if (sameActiveConfiguration) {
        return {
          ...link,
          status: state.status,
          session: state.session,
          rebootRequired:
            current.rebootRequired || (state.session.fontAssets?.rebootRequired ?? false)
        }
      }
      const freshConnection = current.status !== 'connected'
      return {
        ...link,
        status: state.status,
        session: state.session,
        connectionRevision: current.connectionRevision + (freshConnection ? 1 : 0),
        activeConfiguration,
        ...(freshConnection ? { runningConfiguration: activeConfiguration } : {}),
        ...(current.hasLocalDraft || state.session.newerDocuments.length > 0
          ? {}
          : adoptedDraft(current, adopt(activeConfiguration), activeConfiguration)),
        rebootRequired: state.session.fontAssets?.rebootRequired ?? false
      }
    }),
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
      session,
      activeConfiguration: session.configuration,
      rebootRequired: current.rebootRequired || (session.fontAssets?.rebootRequired ?? false)
    })
  },
  discardDraft: () => {
    const { session, reloadDraft } = get()
    if (session && session.newerDocuments.length === 0) {
      reloadDraft(session)
      return
    }
    const lostWork = isUnsaved(get())
    const change = withoutDraft(get())
    if (!change) return
    set({ ...change, ...(lostWork ? { replacement: {} } : {}) })
  },
  setOfflineBoard: (offlineBoard) => set({ offlineBoard }),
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
  useDeviceStore.setState({ ...change, editRecorded: false })
  if (settings) useTemplateSettingsStore.getState().restore(settings)
}

function recordHistory(current: DeviceStore): Partial<DeviceStore> {
  const grouped = current.editDepth > 0 && current.editRecorded
  if (current.draft === undefined || grouped) return {}
  return {
    past: [...current.past, current.draft].slice(-MAXIMUM_HISTORY_ENTRIES),
    future: [],
    editRecorded: true
  }
}

export { formatConfiguration } from './draft/draft-text'
