import type { DeviceSession } from '@shared/device'
import { useConnectionStore } from './connection-store'

export function useHeldSession(): DeviceSession | undefined {
  return useConnectionStore((state) => state.session ?? state.heldSession)
}
