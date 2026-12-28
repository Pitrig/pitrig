import { create } from 'zustand'

import type {
  DeviceActivity,
  DeviceConnection,
  DeviceError,
  DeviceScanProgress,
  DeviceSession,
  DeviceStatus,
  PitrigBoardId
} from '@shared/device'

export interface ConnectionState {
  status: DeviceStatus
  session?: DeviceSession
  heldSession?: DeviceSession
  connection?: DeviceConnection
  scan?: DeviceScanProgress
  error?: DeviceError
  activity?: DeviceActivity
  board?: string
  opened: boolean
  connectionRevision: number
  offlineBoard?: PitrigBoardId
}

interface ConnectionStore extends ConnectionState {
  setOfflineBoard: (board?: PitrigBoardId) => void
}

export function boardReturns(activity: DeviceActivity | undefined): boolean {
  return activity === 'save' || activity === 'restart' || activity === 'update'
}

export const useConnectionStore = create<ConnectionStore>((set) => ({
  status: 'disconnected',
  opened: false,
  connectionRevision: 0,
  setOfflineBoard: (offlineBoard) => set({ offlineBoard })
}))
