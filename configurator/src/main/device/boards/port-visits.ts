import type { SerialPort } from 'serialport'

import type { DeviceInfo } from '../../../shared/device'
import type { SerialTrafficLog } from '../../../shared/serial-traffic'
import { t } from '@shared/ui-text'
import { DeviceServiceError } from '../device-errors'
import { identifyPitrig } from '../device-probe'
import type { PortLeases } from '../serial/port-leases'
import { openPortFor, type PortOpening } from '../serial/port-opening'
import type { PortRecord } from '../serial/port-registry'
import type { SpeedList } from '../serial/probe-speeds'
import { closePort } from '../serial/serial-port-lifecycle'

export interface Visit {
  record: PortRecord
  speeds: SpeedList
  holdUntil: number
  fromPlugin: boolean
}

export interface Visited {
  info: DeviceInfo
  baudRate: number
}

export class PortVisits {
  private readonly stops = new Set<() => Promise<void>>()

  constructor(
    private readonly leases: PortLeases,
    private readonly onSerialTraffic?: (log: SerialTrafficLog) => void
  ) {}

  async stopAll(): Promise<void> {
    await Promise.all([...this.stops].map((stop) => stop()))
  }

  async identify({ record, speeds, holdUntil, fromPlugin }: Visit): Promise<Visited> {
    const { path } = record
    let pending: SerialPort | undefined
    let stopped = false
    let finish = (): void => undefined
    const finished = new Promise<void>((resolve) => {
      finish = resolve
    })
    const stop = async (): Promise<void> => {
      stopped = true
      await closePort(pending)
      await finished
    }
    const opening: PortOpening = {
      leases: { take: (taken) => this.leases.visit(taken, stop, fromPlugin) },
      onSerialTraffic: this.onSerialTraffic,
      ensureCurrent: () => {
        if (stopped) {
          throw new DeviceServiceError('cancelled', t('device.deviceConnection.deviceScanWasCancelled'))
        }
      },
      holdPending: (port) => {
        pending = port
      },
      pending: () => pending
    }
    this.stops.add(stop)
    try {
      const opened = await openPortFor(opening, record, speeds, 0, identifyPitrig, holdUntil)
      const { baudRate } = opened.port
      await closePort(opened.port)
      opened.traffic.flush()
      this.leases.leave(path, { baudRate, fields: null })
      return { info: opened.value, baudRate }
    } catch (error) {
      this.leases.leave(path)
      throw error
    } finally {
      this.stops.delete(stop)
      finish()
    }
  }
}
