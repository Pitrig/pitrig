import { useEffect } from 'react'

import type { BoardsSnapshot } from '@shared/boards'
import type { DeviceState } from '@shared/device'
import type { KeptWork } from '@shared/draft-keeper'
import { writeEventLog } from '@/lib/event-log'
import { applyDeviceState, showBoardOf } from '@/features/device/apply-device-state'
import { useConnectionStore } from '@/features/device/connection-store'
import { startKeeping } from '@/features/device/draft/draft-keeper'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useUpdateAllStore } from '@/features/updates/update-all-store'
import { useBoardsStore } from './boards-store'
import { shelveKeptWork } from './work-shelf'

let reading: Promise<KeptWork[]> | undefined

function readKeptWork(): Promise<KeptWork[]> {
  reading ??= window.pitrig.draftKeeper.read().catch(() => [])
  return reading
}

function begin(kept: readonly KeptWork[], state: DeviceState): void {
  if (!useBoardsStore.getState().ready) {
    shelveKeptWork(kept, new Set(useBoardsStore.getState().boards.map(({ key }) => key)))
    showBoardOf(state)
    useBoardsStore.setState({ ready: true })
  }
  applyDeviceState(state)
}

export function useBoardWork(): void {
  useEffect(() => {
    const { boards, getDeviceState, onDeviceStateChanged } = window.pitrig
    let stopped = false
    let begun = false
    let latest: DeviceState | undefined
    let listed: BoardsSnapshot | undefined
    let stopKeeping = (): void => undefined
    const stopState = onDeviceStateChanged((state) => {
      writeEventLog('Device state changed', state)
      latest = state
      if (begun) applyDeviceState(state)
    })
    const stopBoards = boards.onChanged((snapshot) => {
      listed = snapshot
      useBoardsStore.setState(snapshot)
    })
    const stopUpdates = useUpdateAllStore.subscribe(({ running }, previous) => {
      const ended = previous.running && !running
      if (ended && begun && latest && showBoardOf(latest)) applyDeviceState(latest)
    })
    void Promise.all([readKeptWork(), boards.get(), getDeviceState()]).then(
      ([kept, snapshot, state]) => {
        if (stopped) return
        useBoardsStore.setState(listed ?? snapshot)
        writeEventLog('Initial device state', state)
        latest ??= state
        begin(kept, latest)
        begun = true
        stopKeeping = startKeeping()
      }
    )
    return () => {
      stopped = true
      stopState()
      stopBoards()
      stopUpdates()
      stopKeeping()
    }
  }, [])
  useWorkReport()
}

function useWorkReport(): void {
  const ready = useBoardsStore((state) => state.ready)
  const chosen = useConnectionStore((state) => state.board !== undefined)
  const model = useDraftStore((state) => state.draft?.board)
  const offline = chosen ? undefined : model
  useEffect(() => {
    if (ready) void window.pitrig.boards.reportWork(offline === undefined ? {} : { offline })
  }, [offline, ready])
}
