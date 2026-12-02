import { useState } from 'react'

import type { DeviceSession } from '@shared/device'
import { boardReturns, useDeviceStore } from './device-store'

export function useHeldSession(): DeviceSession | undefined {
  return useDeviceStore((state) => state.session ?? state.heldSession)
}

export function usePageRevision(): number {
  const revision = useDeviceStore((state) => state.connectionRevision)
  const returns = useDeviceStore((state) => boardReturns(state.activity))
  const [page, setPage] = useState({ seen: revision, shown: revision })
  if (page.seen === revision) return page.shown
  const shown = returns ? page.shown : revision
  setPage({ seen: revision, shown })
  return shown
}
