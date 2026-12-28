import { setTimeout as sleep } from 'node:timers/promises'

import type { SerialPort } from 'serialport'

import {
  BOARD_PROFILES,
  DEFAULT_BAUD_RATE,
  type DeviceConnection,
  type DeviceSession,
  type PitrigBoardId
} from '../../../shared/device'
import { usbPortKind, type UsbPortKind } from '../../../shared/usb-ports'
import { toDeviceError } from '../device-errors'
import { changePortSpeed } from './serial-port-lifecycle'

export type SpeedList = readonly [number, ...number[]]

export const STARTING_MS = 15_000

const HOLD_RETRY_MS = 250

export function speedMatters(kind: UsbPortKind): boolean {
  return kind === 'bridge' || kind === 'other'
}

export function boardSpeed(board: PitrigBoardId): number {
  return BOARD_PROFILES[board].telemetryUartBaudRate ?? DEFAULT_BAUD_RATE
}

export function speedsAfterRestart(
  connection: DeviceConnection,
  session: DeviceSession | undefined
): SpeedList {
  if (!session || !speedMatters(usbPortKind(connection))) return [connection.baudRate]
  const stored = session.configuration.telemetry_transport?.uart?.baud_rate
  const usual = [connection.baudRate, boardSpeed(session.info.boardId)]
  const speeds = stored === undefined ? [...usual, DEFAULT_BAUD_RATE] : [stored, ...usual]
  const [first = connection.baudRate, ...others] = new Set(speeds)
  return [first, ...others]
}

export async function probeWhileHeld<T>(
  probe: () => Promise<T>,
  port: SerialPort,
  speeds: SpeedList,
  holdUntil: number | undefined
): Promise<T> {
  for (;;) {
    try {
      return await probe()
    } catch (error) {
      const { code } = toDeviceError(error)
      if (holdUntil === undefined || !port.isOpen || Date.now() >= holdUntil) throw error
      if (code === 'unknown_board') throw error
      await sleep(HOLD_RETRY_MS)
      const next = speeds[(speeds.indexOf(port.baudRate) + 1) % speeds.length]
      if (next === undefined || next === port.baudRate) continue
      if (code === 'no_answer') await changePortSpeed(port, next)
    }
  }
}
