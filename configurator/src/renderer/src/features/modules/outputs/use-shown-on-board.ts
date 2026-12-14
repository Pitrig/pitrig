import { useBoardSyncStore } from '@/features/device/save/board-sync-store'
import { useDraftState } from '@/features/device/draft/draft-state'

export function useShownOnBoard(): { connected: boolean; onBoard: boolean } {
  const { connected, liveApplyAllowed } = useDraftState()
  const asking = useBoardSyncStore((state) => state.question !== undefined)
  return { connected, onBoard: connected && liveApplyAllowed && !asking }
}
