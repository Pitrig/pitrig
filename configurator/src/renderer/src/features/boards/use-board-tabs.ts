import { useEffect, useMemo, useState } from 'react'

import { UNPLUGGED_TAB_MS, type BoardEntry } from '@shared/boards'
import { useTemplateSettingsStore } from '@/features/configuration/editor/template-settings'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { hasWorkToKeep } from '@/features/device/draft/unsaved-work'
import { useUpdateStore } from '@/features/updates/update-store'
import { boardTabs, type BoardTab } from './board-tabs'
import { useBoardLink } from './board-link'
import { useBoardsStore } from './boards-store'

const LATE_MS = 50

export function useBoardTabs(): readonly BoardTab[] {
  const boards = useBoardsStore((state) => state.boards)
  const waiting = useBoardsStore((state) => state.waiting)
  const selected = useConnectionStore((state) => state.board)
  const model = useConnectionStore((state) => state.session?.info.boardId ?? state.offlineBoard)
  const drawn = useDraftStore((state) => state.draft?.board)
  const released = useUpdateStore(({ status }) =>
    status?.enabled ? status.releasedFirmware : undefined
  )
  const link = useBoardLink()
  const unsaved = useUnsavedWork()
  const now = useUnpluggedClock(boards)
  return useMemo(
    () =>
      boardTabs({
        boards,
        waiting,
        selected,
        link,
        unsaved,
        model: selected === undefined ? drawn : (model ?? drawn),
        released,
        now
      }),
    [boards, waiting, selected, link, unsaved, model, drawn, released, now]
  )
}

function useUnsavedWork(): boolean {
  useTemplateSettingsStore(hasWorkToKeep)
  return useDraftStore(hasWorkToKeep)
}

function useUnpluggedClock(boards: readonly BoardEntry[]): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const ends = boards.flatMap(({ goneAt }) =>
      goneAt === undefined || goneAt + UNPLUGGED_TAB_MS <= now ? [] : [goneAt + UNPLUGGED_TAB_MS]
    )
    if (ends.length === 0) return undefined
    const wait = Math.max(0, Math.min(...ends) - Date.now()) + LATE_MS
    const timer = window.setTimeout(() => setNow(Date.now()), wait)
    return () => window.clearTimeout(timer)
  }, [boards, now])
  return now
}
