import type { PitrigBoardId } from '../../../shared/device'
import type { UsbPortKind } from '../../../shared/usb-ports'
import type { BoardRoster } from './board-roster'

const RETRY_MS = 2_000
const STEADY_MS = 10_000
const MAXIMUM_TRIES = 3
const TAKING_ORDER: readonly UsbPortKind[] = ['pitrig', 'usb_jtag', 'bridge']

export interface Circumstances {
  selected: string | undefined
  playing: boolean
  offline: PitrigBoardId | undefined
  now: number
}

export class BoardPlan {
  private wanted = true
  private tries = 0
  private retryAt = 0
  private steadyAt = Number.POSITIVE_INFINITY
  private seen = new Map<string, number>()
  private readonly arrived = new Set<string>()
  private readonly firstStart: boolean

  constructor(private readonly roster: BoardRoster) {
    this.firstStart = roster.selected === undefined
  }

  get patient(): boolean {
    return this.tries < MAXIMUM_TRIES
  }

  rest(): void {
    this.wanted = false
    this.tries = 0
    this.arrived.clear()
  }

  lost(): boolean {
    this.wanted = this.patient
    return this.wanted
  }

  began(): void {
    this.arrived.clear()
    this.tries += 1
  }

  failed(now: number): void {
    this.wanted = this.patient
    this.retryAt = now + RETRY_MS
  }

  observe(selected: string | undefined, connected: boolean, now: number): void {
    this.steadyAt = connected ? Math.min(this.steadyAt, now + STEADY_MS) : Number.POSITIVE_INFINITY
    if (now >= this.steadyAt) this.rest()
    const seen = new Map<string, number>()
    for (const { key } of this.roster.boards) {
      const port = this.roster.portOf(key)
      if (!port) continue
      seen.set(key, port.cameAt)
      if (this.seen.get(key) === port.cameAt) continue
      if (key === selected) {
        this.wanted = true
        this.tries = 0
      } else if (port.cameAt > 0 || this.firstStart) {
        this.arrived.add(key)
      }
    }
    this.seen = seen
    if (connected) this.wanted = false
  }

  next({ selected, playing, offline, now }: Circumstances): string | undefined {
    if (selected !== undefined) {
      const due = this.wanted && this.patient && now >= this.retryAt
      return due && this.roster.portOf(selected) ? selected : undefined
    }
    if (playing) this.leaveBridges()
    const candidates = [...this.arrived].flatMap((key) => {
      const port = this.roster.portOf(key)
      if (!port) return []
      if (offline !== undefined && offline !== this.roster.board(key)?.board) return []
      return [{ key, rank: TAKING_ORDER.indexOf(port.kind) }]
    })
    return candidates.sort((left, right) => left.rank - right.rank)[0]?.key
  }

  private leaveBridges(): void {
    for (const key of [...this.arrived]) {
      const port = this.roster.portOf(key)
      if (port?.kind === 'bridge' && port.cameAt === 0) this.arrived.delete(key)
    }
  }
}
