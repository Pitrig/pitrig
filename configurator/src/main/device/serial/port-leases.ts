import { setTimeout as sleep } from 'node:timers/promises'

import type { SerialPort } from 'serialport'

import type { DeviceErrorCode } from '../../../shared/device'
import type { PluginBoard } from '../../../shared/telemetry-bridge'
import { DeviceServiceError, toDeviceError } from '../device-errors'
import { openPort } from './serial-port-lifecycle'

const OPEN_ATTEMPTS = 5
const OPEN_RETRY_MS = 200
const PROBE_ATTEMPTS = 3
const PROBE_RETRY_MS = 1_000
const HANDOVER_FAULTS: readonly DeviceErrorCode[] = [
  'not_pitrig',
  'no_answer',
  'board_busy',
  'damaged_reply'
]

export interface PortHandback {
  baudRate: number
  fields: string | null
}

export interface PortClaims {
  acquire: (path: string) => Promise<boolean>
  release: (path: string, handback?: PortHandback) => void
  runningFields: () => string | null
  pluginBoards: () => PluginBoard[]
}

export function samePort(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase()
}

export class PortLeases {
  private claims: PortClaims | undefined
  private readonly held = new Set<string>()
  private readonly visits = new Map<string, () => Promise<void>>()

  attach(claims: PortClaims): void {
    this.claims = claims
  }

  async take(path: string, ensureWanted?: () => void): Promise<boolean> {
    await this.visits.get(path)?.()
    ensureWanted?.()
    this.held.add(path)
    return (await this.claims?.acquire(path)) ?? false
  }

  async visit(path: string, stop: () => Promise<void>, fromPlugin: boolean): Promise<boolean> {
    this.visits.set(path, stop)
    return fromPlugin ? ((await this.claims?.acquire(path)) ?? false) : false
  }

  leave(path: string, handback?: PortHandback): void {
    if (this.visits.delete(path)) this.claims?.release(path, handback)
  }

  keepOnly(path: string): void {
    for (const held of [...this.held]) {
      if (held !== path) this.drop(held)
    }
  }

  runningFields(): string | null {
    return this.claims?.runningFields() ?? null
  }

  handBack(path: string | undefined, handback: PortHandback | undefined): void {
    if (path !== undefined && handback !== undefined && this.held.delete(path)) {
      this.claims?.release(path, handback)
    }
    this.dropAll()
  }

  dropAll(): void {
    for (const held of [...this.held]) this.drop(held)
  }

  pluginBoards(): PluginBoard[] {
    return this.claims?.pluginBoards() ?? []
  }

  private drop(path: string): void {
    if (this.held.delete(path)) this.claims?.release(path)
  }
}

export async function openWhenFree(port: SerialPort, fromPlugin: boolean): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await openPort(port)
      return
    } catch (error) {
      if (!fromPlugin || attempt >= OPEN_ATTEMPTS || toDeviceError(error).code !== 'port_busy') {
        throw error
      }
      await sleep(OPEN_RETRY_MS)
    }
  }
}

export async function probeAfterHandover<T>(
  probe: () => Promise<T>,
  fromPlugin: boolean
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await probe()
    } catch (error) {
      const retry =
        fromPlugin &&
        attempt < PROBE_ATTEMPTS &&
        error instanceof DeviceServiceError &&
        HANDOVER_FAULTS.includes(error.code)
      if (!retry) throw error
      await sleep(PROBE_RETRY_MS)
    }
  }
}
