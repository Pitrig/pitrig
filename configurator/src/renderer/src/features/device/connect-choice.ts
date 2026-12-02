import { create } from 'zustand'

import { writeEventLog } from '@/lib/event-log'
import { DEFAULT_BAUD_RATE, type DeviceResult, type DeviceState } from '@shared/device'

export const AUTO_PORT_ID = 'auto'

interface ConnectChoice {
  portId: string
  baudRate: number
}

export const useConnectChoice = create<ConnectChoice>(() => ({
  portId: AUTO_PORT_ID,
  baudRate: DEFAULT_BAUD_RATE
}))

export async function connectChosen(): Promise<DeviceResult<DeviceState>> {
  const request = useConnectChoice.getState()
  if (request.portId === AUTO_PORT_ID) {
    writeEventLog('Auto-connect requested')
    const result = await window.pitrig.autoConnectDevice()
    writeEventLog('Auto-connect completed', result)
    return result
  }
  writeEventLog('Manual connection requested', request)
  const result = await window.pitrig.connectDevice(request)
  writeEventLog('Manual connection completed', result)
  return result
}

export function connectAutomatically(): Promise<DeviceResult<DeviceState>> {
  useConnectChoice.setState({ portId: AUTO_PORT_ID })
  return connectChosen()
}
