import { useEffect, useRef } from 'react'

import { dismissNotice, type Notice } from './notice-store'

const LIFETIME: Partial<Record<Notice['kind'], number>> = { success: 8000, info: 12000 }

export function useNoticeLifetime(notices: readonly Notice[], paused: boolean): void {
  const remaining = useRef(new WeakMap<Notice, number>())
  useEffect(() => {
    const memory = remaining.current
    if (paused) return undefined
    const started = Date.now()
    const timers = notices.flatMap((notice) => {
      const full = LIFETIME[notice.kind]
      if (full === undefined) return []
      const left = memory.get(notice) ?? full
      return [{ notice, left, id: window.setTimeout(() => dismissNotice(notice), left) }]
    })
    return () => {
      const spent = Date.now() - started
      for (const { notice, left, id } of timers) {
        window.clearTimeout(id)
        memory.set(notice, Math.max(0, left - spent))
      }
    }
  }, [notices, paused])
}
