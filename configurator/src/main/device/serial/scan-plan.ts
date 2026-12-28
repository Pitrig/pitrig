import { AUTOMATIC_BAUD_RATES, DEFAULT_BAUD_RATE } from '../../../shared/device'
import { usbPortKind, type UsbPortKind } from '../../../shared/usb-ports'
import type { PortRecord } from './port-registry'

interface ScanTry {
  record: PortRecord
  baudRate: number
}

interface ScanPlan {
  ports: PortRecord[]
  tries: ScanTry[]
}

export const BRIDGE_FIRST_RATES = [460_800, 921_600, 115_200] as const
const KIND_ORDER: readonly UsbPortKind[] = ['pitrig', 'bridge', 'other', 'usb_jtag']

function kindOf(record: PortRecord): UsbPortKind {
  return usbPortKind(record.summary)
}

function firstPassRates(kind: UsbPortKind): number[] {
  if (kind === 'pitrig') return [DEFAULT_BAUD_RATE]
  return kind === 'bridge' ? [...BRIDGE_FIRST_RATES] : []
}

function secondPassRates(kind: UsbPortKind): number[] {
  const done = firstPassRates(kind)
  return AUTOMATIC_BAUD_RATES.filter((rate) => !done.includes(rate))
}

function isScanCandidate(record: PortRecord): boolean {
  return !record.bluetooth && record.likelyUsb
}

export function planScan(records: readonly PortRecord[]): ScanPlan {
  const ports = records
    .filter(isScanCandidate)
    .sort(
      (left, right) =>
        KIND_ORDER.indexOf(kindOf(left)) - KIND_ORDER.indexOf(kindOf(right)) ||
        left.scanPriority - right.scanPriority
    )
  const tries = [firstPassRates, secondPassRates].flatMap((ratesOf) =>
    ports.flatMap((record) =>
      ratesOf(kindOf(record)).map((baudRate): ScanTry => ({ record, baudRate }))
    )
  )
  return { ports, tries }
}
