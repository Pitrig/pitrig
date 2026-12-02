import { useBoardSyncStore } from '@/features/device/board-sync-store'
import { useDraftState } from '@/features/device/draft-state'

export function useShownOnBoard(): { connected: boolean; onBoard: boolean } {
  const { connected, liveApplyAllowed } = useDraftState()
  const asking = useBoardSyncStore((state) => state.question !== undefined)
  return { connected, onBoard: connected && liveApplyAllowed && !asking }
}
