import { setTimeout as sleep } from 'node:timers/promises'

import type { SerialPort } from 'serialport'

import {
  AUTOMATIC_BAUD_RATES,
  DEFAULT_BAUD_RATE,
  type DeviceSession,
  type PitrigBoardId
} from '../../shared/device'
import { BOARD_INSTALL } from '../../shared/first-install'
import { usbPortKind, type UsbPortKind } from '../../shared/usb-ports'
import { toDeviceError } from '../device/device-errors'
import { probePitrig } from '../device/device-probe'
import type { InstallClaim } from '../device/install-claim'
import { boardSpeed, speedMatters } from '../device/serial/probe-speeds'
import {
  changePortSpeed,
  closePort,
  createSerialPort,
  openPort
} from '../device/serial/serial-port-lifecycle'

const PROBE_MS: Record<UsbPortKind, number> = {
  pitrig: 3_000,
  usb_jtag: 12_000,
  bridge: 5_000,
  other: 5_000
}
const PROBE_RETRY_MS = 500

export async function findExistingFirmware(
  claim: InstallClaim,
  board: PitrigBoardId,
  signal: AbortSignal
): Promise<DeviceSession | undefined> {
  if (claim.session) return claim.session
  const kind = usbPortKind(claim.summary)
  if (kind === 'usb_jtag' && !BOARD_INSTALL[board].separateLinkConnector) return undefined
  const usual = speedMatters(kind) ? boardSpeed(board) : DEFAULT_BAUD_RATE
  const others = speedMatters(kind) ? AUTOMATIC_BAUD_RATES.filter((speed) => speed !== usual) : []
  const port = createSerialPort(claim.path, usual)
  await openPort(port)
  try {
    const session = await askWhile(port, PROBE_MS[kind], true, signal)
    if (session) return session
    for (const speed of others) {
      if (signal.aborted || !port.isOpen) break
      await changePortSpeed(port, speed)
      const found = await askWhile(port, PROBE_MS[kind], false, signal)
      if (found) return found
    }
    return undefined
  } finally {
    await closePort(port)
  }
}

async function askWhile(
  port: SerialPort,
  milliseconds: number,
  throughSilence: boolean,
  signal: AbortSignal
): Promise<DeviceSession | undefined> {
  const deadline = Date.now() + milliseconds
  while (Date.now() < deadline && !signal.aborted) {
    try {
      return await probePitrig(port, () => undefined)
    } catch (error) {
      if (!throughSilence && toDeviceError(error).code === 'no_answer') return undefined
      await sleep(PROBE_RETRY_MS)
    }
  }
  return undefined
}
