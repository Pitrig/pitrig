import { useEffect, useRef } from 'react'
import { create } from 'zustand'

import { documentsDiffering } from '@shared/configuration-documents'
import { CONFIGURATION_DOCUMENT_IDS } from '@shared/configuration-schema'
import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import type { DeviceInfo } from '@shared/device'
import { useConnectionStore } from '../connection-store'
import { useDraftStore } from '../draft/draft-store'

type SyncReason = 'connected' | 'board_changed'

interface SyncQuestion {
  key: string
  reason: SyncReason
  documents: ConfigurationDocumentId[]
  open: boolean
}

interface BoardSyncStore {
  question?: SyncQuestion
  resolvedKey?: string
  ask: (question: Omit<SyncQuestion, 'open'>) => void
  defer: () => void
  reopen: () => void
  resolve: () => void
  settle: (key: string) => void
  dismiss: () => void
  clear: () => void
}

export const useBoardSyncStore = create<BoardSyncStore>((set) => ({
  ask: (question) =>
    set((current) => {
      if (current.resolvedKey === question.key || current.question?.key === question.key) {
        return {}
      }
      return { question: { ...question, open: true } }
    }),
  defer: () =>
    set((current) => (current.question ? { question: { ...current.question, open: false } } : {})),
  reopen: () =>
    set((current) => (current.question ? { question: { ...current.question, open: true } } : {})),
  resolve: () => set((current) => ({ question: undefined, resolvedKey: current.question?.key })),
  settle: (key) => set({ question: undefined, resolvedKey: key }),
  dismiss: () => set({ question: undefined }),
  clear: () => set({ question: undefined, resolvedKey: undefined })
}))

export function useBoardSync(dirtyDocuments: ConfigurationDocumentId[], paused: boolean, held = false): void {
  const connected = useConnectionStore((state) => state.status === 'connected')
  const revision = useConnectionStore((state) => state.connectionRevision)
  const info = useConnectionStore((state) => state.session?.info)
  const seenRevision = useRef<number | undefined>(undefined)
  const key = `${revision}:${storedKey(info)}`

  useEffect(() => {
    const sync = useBoardSyncStore.getState()
    if (held) {
      seenRevision.current = undefined
      return
    }
    if (paused) {
      if (connected) seenRevision.current = revision
      sync.settle(key)
      return
    }
    if (!connected) {
      seenRevision.current = undefined
      sync.clear()
      return
    }
    const reason: SyncReason = seenRevision.current === revision ? 'board_changed' : 'connected'
    seenRevision.current = revision
    const device = useDraftStore.getState()
    const documents = device.hasLocalDraft
      ? documentsDiffering(device.draft, device.activeConfiguration)
      : []
    if (documents.length === 0) {
      sync.dismiss()
      return
    }
    sync.ask({ key, documents, reason })
  }, [connected, held, key, paused, revision])

  const question = useBoardSyncStore((state) => state.question)
  useEffect(() => {
    if (question && dirtyDocuments.length === 0) useBoardSyncStore.getState().dismiss()
  }, [dirtyDocuments, question])
}

function storedKey(info: DeviceInfo | undefined): string {
  if (!info) return 'none'
  return CONFIGURATION_DOCUMENT_IDS.map(
    (id) => `${id}=${info.documents[id].outcome}:${info.documents[id].generation}`
  ).join(',')
}
