import { useEffect, useRef } from 'react'
import { create } from 'zustand'

import { documentsDiffering } from '@shared/configuration-documents'
import { CONFIGURATION_DOCUMENT_IDS } from '@shared/configuration-schema'
import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import type { DeviceInfo } from '@shared/device'
import { useConnectionStore } from '../connection-store'
import { useDraftStore } from '../draft/draft-store'

const NOTHING_STORED = 'none'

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
  seen?: string
  ask: (question: Omit<SyncQuestion, 'open'>) => void
  defer: () => void
  reopen: () => void
  resolve: () => void
  settle: (key: string) => void
  clear: () => void
}

interface BoardSyncPauses {
  saving: boolean
  updating: boolean
  unreadable: boolean
  held: boolean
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
  resolve: () => set((current) => settled(current.question?.key, current.seen)),
  settle: (key) => set((current) => settled(key, current.seen)),
  clear: () => set({ question: undefined, resolvedKey: undefined })
}))

export function useBoardSync(
  dirtyDocuments: ConfigurationDocumentId[],
  { saving, updating, unreadable, held }: BoardSyncPauses
): void {
  const connected = useConnectionStore((state) => state.status === 'connected')
  const revision = useConnectionStore((state) => state.connectionRevision)
  const info = useConnectionStore((state) => state.session?.info)
  const seenRevision = useRef<number | undefined>(undefined)
  const key = `${revision}:${storedKey(info)}`

  useEffect(() => {
    const sync = useBoardSyncStore.getState()
    if (saving || updating) {
      if (connected) seenRevision.current = revision
      const answered = saving || sync.question === undefined
      if (answered && (!held || sync.resolvedKey !== undefined)) sync.settle(key)
      return
    }
    if (!connected) {
      seenRevision.current = undefined
      if (!held) sync.clear()
      return
    }
    const reason: SyncReason = seenRevision.current === revision ? 'board_changed' : 'connected'
    seenRevision.current = held ? undefined : revision
    if (unreadable) {
      sync.clear()
      return
    }
    const device = useDraftStore.getState()
    const documents = device.hasLocalDraft
      ? documentsDiffering(device.draft, device.activeConfiguration)
      : []
    if (documents.length === 0 || sync.seen === storedIn(key)) {
      sync.settle(key)
      return
    }
    if (!held) sync.ask({ key, documents, reason })
  }, [connected, held, key, revision, saving, unreadable, updating])

  const question = useBoardSyncStore((state) => state.question)
  useEffect(() => {
    if (question && dirtyDocuments.length === 0) useBoardSyncStore.getState().resolve()
  }, [dirtyDocuments, question])
}

function settled(key: string | undefined, seen: string | undefined): Partial<BoardSyncStore> {
  const stored = key === undefined ? NOTHING_STORED : storedIn(key)
  return {
    question: undefined,
    resolvedKey: key,
    seen: stored === NOTHING_STORED ? seen : stored
  }
}

function storedIn(key: string): string {
  return key.slice(key.indexOf(':') + 1)
}

function storedKey(info: DeviceInfo | undefined): string {
  if (!info) return NOTHING_STORED
  return CONFIGURATION_DOCUMENT_IDS.map(
    (id) => `${id}=${info.documents[id].outcome}:${info.documents[id].generation}`
  ).join(',')
}
