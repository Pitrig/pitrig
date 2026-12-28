import type { SerialPort } from 'serialport'

import type { SerialTrafficLog } from '../../../shared/serial-traffic'
import { openWhenFree, probeAfterHandover, type PortLeases } from './port-leases'
import type { PortRecord } from './port-registry'
import { probeWhileHeld, type SpeedList } from './probe-speeds'
import { closePort, createSerialPort } from './serial-port-lifecycle'
import { SerialTrafficReporter } from './serial-traffic-reporter'
import type { TrafficCallback } from './serial-request'

export interface PortOpening {
  readonly leases: Pick<PortLeases, 'take'>
  readonly onSerialTraffic: ((log: SerialTrafficLog) => void) | undefined
  ensureCurrent: (token: number) => void
  holdPending: (port: SerialPort | undefined) => void
  pending: () => SerialPort | undefined
}

interface OpenedPort<T> {
  port: SerialPort
  traffic: SerialTrafficReporter
  value: T
}

export async function openPortFor<T>(
  opening: PortOpening,
  record: PortRecord,
  baudRates: SpeedList,
  token: number,
  probe: (port: SerialPort, onTraffic: TrafficCallback) => Promise<T>,
  holdUntil?: number
): Promise<OpenedPort<T>> {
  const ensureWanted = (): void => opening.ensureCurrent(token)
  ensureWanted()
  const fromPlugin = await opening.leases.take(record.path, ensureWanted)
  ensureWanted()
  const port = createSerialPort(record.path, baudRates[0])
  opening.holdPending(port)
  const traffic = new SerialTrafficReporter(
    opening.onSerialTraffic,
    record.path,
    () => port.baudRate
  )

  try {
    await openWhenFree(port, fromPlugin)
    opening.ensureCurrent(token)
    const value = await probeWhileHeld(
      () =>
        probeAfterHandover(
          () => probe(port, (direction, data) => traffic.write(direction, data)),
          fromPlugin
        ),
      port,
      baudRates,
      holdUntil
    )
    opening.ensureCurrent(token)
    opening.holdPending(undefined)
    return { port, traffic, value }
  } catch (error) {
    if (opening.pending() === port) opening.holdPending(undefined)
    await closePort(port)
    traffic.flush()
    throw error
  }
}
