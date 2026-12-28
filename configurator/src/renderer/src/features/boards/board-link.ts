import { useMemo } from 'react'

import { useConnectionStore } from '@/features/device/connection-store'
import { useSaveToBoardStore } from '@/features/device/save/save-to-board-store'
import { useBoardUpdateStore } from '@/features/firmware-update/board-update-store'
import { useUpdateAllStore } from '@/features/updates/update-all-store'
import { useUpdateStore } from '@/features/updates/update-store'
import { lineOfSelected, type BoardLinkState } from './board-state'
import { useBoardsStore } from './boards-store'

interface Progress {
  completed: number
  total: number
}

function percentOf(progress: Progress | undefined): number | undefined {
  if (!progress || progress.total <= 0) return undefined
  return Math.min(100, Math.round((progress.completed / progress.total) * 100))
}

export function useBoardLink(): BoardLinkState {
  const status = useConnectionStore((state) => state.status)
  const activity = useConnectionStore((state) => state.activity)
  const safeMode = useConnectionStore((state) => state.session?.info.health?.safeMode ?? false)
  const saved = useSaveToBoardStore((state) => percentOf(state.progress))
  const updated = useBoardUpdateStore((state) => percentOf(state.progress))
  const percent = activity === 'update' ? updated : saved
  return useMemo(
    () => ({ status, activity, percent, safeMode }),
    [status, activity, percent, safeMode]
  )
}

export function useBoardsLocked(): boolean {
  const occupied = useConnectionStore(
    ({ activity }) => activity !== undefined && activity !== 'connect'
  )
  const saving = useSaveToBoardStore((state) => state.running)
  const downloading = useUpdateStore((state) => state.preparing)
  const updating = useBoardUpdateStore((state) => state.running)
  const updatingAll = useUpdateAllStore((state) => state.running)
  return occupied || saving || downloading || updating || updatingAll
}

export function useBoardOpening(): string | undefined {
  const link = useBoardLink()
  const selected = useConnectionStore((state) => state.board)
  const opened = useConnectionStore((state) => state.opened)
  const entry = useBoardsStore(({ boards }) => boards.find(({ key }) => key === selected))
  if (selected === undefined || opened) return undefined
  const { tone, text } = lineOfSelected(entry, link)
  return tone === 'busy' ? text : undefined
}
