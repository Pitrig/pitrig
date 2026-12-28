import type { PitrigBoardId } from '@shared/device'
import type { DraftOwner, KeptWork, ReadDraft } from '@shared/draft-keeper'
import {
  keepWorkOf,
  leaveKeptFile,
  noteKeptFile,
  pauseKeeping,
  type WorkSource
} from '@/features/device/draft/draft-keeper'
import { useDraftStore } from '@/features/device/draft/draft-store'
import {
  modelOfKept,
  openKeptDraft,
  reportUnreadable
} from '@/features/device/draft/open-kept-draft'
import { hasWorkToKeep } from '@/features/device/draft/unsaved-work'
import { useBoardSyncStore } from '@/features/device/save/board-sync-store'
import { useUpdateAllStore } from '@/features/updates/update-all-store'
import { putBench, takeBench, type Bench } from './bench'
import { useBoardsStore } from './boards-store'

interface Shelved {
  model?: PitrigBoardId
  unsaved: boolean
  bench?: Bench
  kept?: ReadDraft
}

const shelf = new Map<DraftOwner, Shelved>()
const withoutBoard = new Set<DraftOwner>([undefined])
let shown: { owner: DraftOwner } | undefined

export function shelveKeptWork(kept: readonly KeptWork[], knownBoards: ReadonlySet<string>): void {
  for (const { board, read } of kept) {
    if (read.kind === 'unreadable') {
      reportUnreadable(read)
      continue
    }
    noteKeptFile(board)
    shelf.set(board, { model: modelOfKept(read), unsaved: true, kept: read })
    if (board !== undefined && !knownBoards.has(board)) withoutBoard.add(board)
  }
}

export function showWorkOf(next: DraftOwner, model: PitrigBoardId | undefined): boolean {
  const stays = shown !== undefined && shown.owner === next
  const hasOwn = stays ? hasWorkToKeep() : shelf.get(next)?.unsaved === true
  const moved = hasOwn ? undefined : workFor(next, model)
  if (stays && !moved) return false
  pauseKeeping()
  if (moved && moved.owner === shown?.owner) {
    useBoardSyncStore.getState().clear()
    keepWorkOf(next, { movedFrom: moved.owner })
  } else {
    if (shown) shelve(shown.owner)
    keepWorkOf(next, takeDown(moved ? moved.owner : next, moved !== undefined))
  }
  if (moved) shelf.delete(next)
  shown = { owner: next }
  useBoardsStore.setState({ waiting: waitingWork() })
  return true
}

function workFor(
  next: DraftOwner,
  model: PitrigBoardId | undefined
): { owner: DraftOwner } | undefined {
  if (next === undefined || model === undefined || useUpdateAllStore.getState().running) {
    return undefined
  }
  const onScreen = useDraftStore.getState().draft?.board
  if (shown && withoutBoard.has(shown.owner) && onScreen === model) return shown
  for (const [owner, work] of shelf) {
    if (withoutBoard.has(owner) && work.model === model) return { owner }
  }
  return undefined
}

function shelve(owner: DraftOwner): void {
  const bench = takeBench()
  const unsaved = hasWorkToKeep()
  const { draft, past } = bench.draft
  const worthKeeping = withoutBoard.has(owner) ? unsaved : draft !== undefined || past.length > 0
  if (worthKeeping) shelf.set(owner, { model: draft?.board, unsaved, bench })
}

function takeDown(owner: DraftOwner, moved: boolean): WorkSource {
  const work = shelf.get(owner)
  shelf.delete(owner)
  putBench(work?.bench)
  if (work?.kept && !openKeptDraft(owner, work.kept)) {
    leaveKeptFile(owner)
    return 'memory'
  }
  if (moved) return { movedFrom: owner }
  return work?.kept ? 'file' : 'memory'
}

function waitingWork(): { owner: DraftOwner; model?: PitrigBoardId }[] {
  return [...shelf].flatMap(([owner, { model, unsaved }]) => (unsaved ? [{ owner, model }] : []))
}
