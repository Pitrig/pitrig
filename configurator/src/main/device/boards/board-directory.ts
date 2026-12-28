import type { DeviceInfo, PitrigBoardId } from '../../../shared/device'
import { usbIdentity } from '../../../shared/usb-ports'
import { chipIdOf, type PortRecord } from '../serial/port-registry'

export interface FoundBoard {
  path: string
  usb: string
  board: PitrigBoardId
  baudRate: number
  firmware?: string
  chipId?: string
}

export interface BoardDirectory {
  at: (path: string) => string | undefined
  recognise: (found: FoundBoard, preferred?: string) => string
  lost: () => void
}

export function foundBoard(record: PortRecord, info: DeviceInfo, baudRate: number): FoundBoard {
  const chipId = info.chipId ?? chipIdOf(record.summary)
  return {
    path: record.path,
    usb: usbIdentity(record.summary),
    board: info.boardId,
    baudRate,
    firmware: info.firmwareVersion,
    ...(chipId === undefined ? {} : { chipId })
  }
}
