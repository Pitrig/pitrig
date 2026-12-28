import { isPortKey } from '@shared/boards'
import type { DraftOwner } from '@shared/draft-keeper'
import { writeEventLog } from '@/lib/event-log'
import { clearConnectionProblem, showConnectionProblem } from '@/features/device/connection-notice'
import { useConnectionStore } from '@/features/device/connection-store'
import { endBoardPreview } from '@/features/modules/preview/end-board-preview'
import { dismissNotice, type Notice } from '@/features/notices/notice-store'
import { useBoardsStore } from './boards-store'

export async function selectBoard(key: DraftOwner): Promise<void> {
  clearConnectionProblem()
  void endBoardPreview()
  const answer = await window.pitrig.boards.select(key === undefined ? {} : { key })
  writeEventLog('Board selected', answer)
  if (answer.ok || answer.error.code === 'cancelled') return
  if (!isPortKey(key) && answer.error.code !== 'busy') return
  const problem = showConnectionProblem(answer.error, () => void selectBoard(key))
  if (isPortKey(key)) dismissWhenGone(problem, key)
}

function dismissWhenGone(problem: Notice, portKey: string): void {
  const stop = useBoardsStore.subscribe(({ boards }) => {
    if (boards.some(({ key }) => key === portKey)) return
    stop()
    dismissNotice(problem)
  })
}

export function selectAgain(): void {
  void selectBoard(useConnectionStore.getState().board)
}

export function returnToBoard(key: DraftOwner): void {
  const { status, board } = useConnectionStore.getState()
  const settled = status === 'connected' || (status === 'disconnected' && board === undefined)
  if (key === undefined ? !settled : status !== 'connected') void selectBoard(key)
}
