import { useState } from 'react'

import type { DeviceSession } from '@shared/device'
import { boardReturns, useConnectionStore } from './connection-store'

export function useHeldSession(): DeviceSession | undefined {
  return useConnectionStore((state) => state.session ?? state.heldSession)
}

export function usePageRevision(): number {
  const revision = useConnectionStore((state) => state.connectionRevision)
  const returns = useConnectionStore((state) => boardReturns(state.activity))
  const [page, setPage] = useState({ seen: revision, shown: revision })
  if (page.seen === revision) return page.shown
  const shown = returns ? page.shown : revision
  setPage({ seen: revision, shown })
  return shown
}
