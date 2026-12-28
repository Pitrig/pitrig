import { create } from 'zustand'

import type { BoardsSnapshot } from '@shared/boards'
import type { PitrigBoardId } from '@shared/device'
import type { DraftOwner } from '@shared/draft-keeper'

export interface WaitingWork {
  owner: DraftOwner
  model?: PitrigBoardId
}

interface BoardsStore extends BoardsSnapshot {
  ready: boolean
  waiting: readonly WaitingWork[]
}

export const useBoardsStore = create<BoardsStore>(() => ({
  boards: [],
  waitsForGame: false,
  ready: false,
  waiting: []
}))

export function boardModel(key: string | undefined): PitrigBoardId | undefined {
  return useBoardsStore.getState().boards.find((board) => board.key === key)?.board
}
