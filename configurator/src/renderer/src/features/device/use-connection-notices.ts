import { useEffect, useRef } from 'react'

import { clearConnectionProblem, showConnectionProblem } from './connection-notice'
import { useConnectionStore } from './connection-store'
import { useSaveToBoardStore } from './save/save-to-board-store'

export function useConnectionNotices(tryAgain: () => void): void {
  const failed = useConnectionStore((state) => state.status === 'error')
  const code = useConnectionStore((state) => state.error?.code)
  const message = useConnectionStore((state) => state.error?.message ?? '')
  const port = useConnectionStore((state) => state.error?.port)
  const saving = useSaveToBoardStore((state) => state.running)
  const ownedBySave = useRef<string>(undefined)
  useEffect(() => {
    if (!failed || code === undefined || code === 'cancelled') {
      ownedBySave.current = undefined
      clearConnectionProblem()
      return
    }
    const shown = `${code}|${message}|${port ?? ''}`
    if (saving) ownedBySave.current = shown
    if (ownedBySave.current === shown) {
      clearConnectionProblem()
      return
    }
    ownedBySave.current = undefined
    showConnectionProblem({ code, message, port }, tryAgain)
  }, [failed, code, message, port, saving, tryAgain])
}
