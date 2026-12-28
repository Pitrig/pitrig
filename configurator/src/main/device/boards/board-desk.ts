import {
  isPortKey,
  portKey,
  type BoardsSnapshot,
  type BoardWorkReport
} from '../../../shared/boards'
import type { DeviceResult, DeviceState } from '../../../shared/device'
import type { SerialTrafficLog } from '../../../shared/serial-traffic'
import type { PluginStatus } from '../../../shared/telemetry-bridge'
import { t } from '@shared/ui-text'
import type { ConnectionManager } from '../device-connection'
import { success } from '../device-errors'
import type { LinkOwner } from '../link-owner'
import type { PortRecord } from '../serial/port-registry'
import type { BoardDirectory, FoundBoard } from './board-directory'
import { BoardLinks } from './board-links'
import { listBoards } from './board-list'
import { BoardPlan } from './board-plan'
import { BoardRoster, type Plugged } from './board-roster'
import type { KnownBoard, KnownBoardsFile } from './known-boards'

const TICK_MS = 500
const TICKS_PER_LOOK = 4
const PLUGIN_ANSWERS_MS = 1_500
const PLUGIN_OPENS_MS = 3_000
const PLUGIN_LEARNS_MS = 8_000

export interface BoardDeskOptions {
  file: KnownBoardsFile
  plugin: () => PluginStatus | undefined
  onChanged: (snapshot: BoardsSnapshot) => void
  onSerialTraffic?: (log: SerialTrafficLog) => void
}

export class BoardDesk implements BoardDirectory {
  private readonly roster: BoardRoster
  private readonly plan: BoardPlan
  private readonly links: BoardLinks
  private readonly startedAt = Date.now()
  private records: readonly PortRecord[] = []
  private timer: NodeJS.Timeout | undefined
  private ticks = 0
  private ready = false
  private stopped = false
  private taking = false
  private work: BoardWorkReport | undefined
  private readonly tried = new Set<string>()
  private published = ''

  constructor(
    private readonly connection: ConnectionManager,
    private readonly owner: LinkOwner,
    private readonly options: BoardDeskOptions
  ) {
    this.roster = new BoardRoster(options.file)
    this.plan = new BoardPlan(this.roster)
    this.links = new BoardLinks({
      connection,
      owner,
      roster: this.roster,
      look: () => this.look(),
      onChecking: () => this.publish(),
      onSerialTraffic: options.onSerialTraffic
    })
    connection.attachDirectory(this, this.roster.selected)
  }

  start(): void {
    this.timer = setInterval(() => void this.tick(), TICK_MS)
    void this.tick()
  }

  async stop(): Promise<void> {
    this.stopped = true
    clearInterval(this.timer)
    await this.links.stop()
    await this.options.file.settled()
  }

  at(path: string): string | undefined {
    return this.roster.keyAt(path)
  }

  recognise(found: FoundBoard, preferred?: string): string {
    const key = this.roster.recognise(found, preferred, Date.now())
    this.publish()
    return key
  }

  lost(): void {
    this.ticks = 0
    if (this.plan.lost()) return
    const message = t('device.deviceConnection.theSerialDeviceWasDisconnected')
    this.connection.setState({ status: 'error', error: { code: 'serial_error', message } })
  }

  async interrupt(): Promise<void> {
    this.plan.rest()
    await this.links.interrupt()
  }

  async select(key: string | undefined): Promise<DeviceResult<DeviceState>> {
    this.plan.rest()
    if (!isPortKey(key)) return this.links.take(key)
    const port = this.roster.strangers().find(({ path }) => portKey(path) === key)
    if (!port || this.links.checking.has(port.path)) return success(this.connection.getState())
    return this.takesStrangers() ? this.links.meet({ port }) : this.links.visit({ port })
  }

  rename(key: string, name: string): void {
    this.roster.rename(key, name)
    this.publish()
  }

  reportWork(work: BoardWorkReport): void {
    this.work = work
  }

  snapshot(): BoardsSnapshot {
    return listBoards({
      roster: this.roster,
      state: this.connection.getState(),
      playing: this.playing,
      checking: this.links.checking,
      tried: this.tried
    })
  }

  private get playing(): boolean {
    return this.options.plugin()?.playing === true
  }

  private async tick(): Promise<void> {
    this.ticks += 1
    if (this.ticks % TICKS_PER_LOOK === 1) await this.look()
    else this.match()
    if (this.stopped) return
    if (this.prepared()) this.act()
    this.publish()
  }

  private async look(): Promise<void> {
    this.records = await this.connection.refreshPortRegistry().catch(() => this.records)
    this.match()
  }

  private match(): void {
    const now = Date.now()
    const { status, session, board } = this.connection.getState()
    this.roster.look(this.records, this.options.plugin()?.boards ?? [], now)
    this.roster.select(board)
    if (session) this.roster.noteFirmware(board, session.info.firmwareVersion)
    this.plan.observe(board, status === 'connected', now)
    for (const path of this.tried) if (!this.roster.port(path)) this.tried.delete(path)
  }

  private prepared(): boolean {
    if (this.ready) return true
    const waited = Date.now() - this.startedAt >= PLUGIN_ANSWERS_MS
    if (!this.work || (!waited && !this.options.plugin())) return false
    this.ready = true
    if (this.playing && this.roster.portOf(this.connection.board)?.kind === 'bridge') {
      this.plan.rest()
      void this.connection.closeDevicePorts({})
    }
    return true
  }

  private act(): void {
    if (this.taking || this.owner.activity !== undefined) return
    const selected = this.connection.board
    const connected = this.connection.getState().status === 'connected'
    const circumstances = { selected, playing: this.playing, offline: this.work?.offline }
    const next = connected ? undefined : this.plan.next({ ...circumstances, now: Date.now() })
    if (next === undefined) this.checkStranger(connected)
    else void this.take(next)
  }

  private async take(key: string): Promise<void> {
    this.taking = true
    this.plan.began()
    try {
      const answer = await this.links.take(key, { itself: true, lastTry: !this.plan.patient })
      if (!answer.ok && answer.error.code !== 'cancelled') this.plan.failed(Date.now())
    } finally {
      this.taking = false
    }
  }

  private takesStrangers(): boolean {
    return this.connection.board === undefined && this.work?.offline === undefined
  }

  private checkStranger(connected: boolean): void {
    if (this.links.checking.size > 0) return
    const port = this.roster.strangers().find((stranger) => this.checksItself(stranger))
    if (!port) return
    this.tried.add(port.path)
    const awaited = this.awaitedOn(port)
    const stranger = { port, expected: awaited ?? this.roster.missing(port.usb)[0] }
    if (awaited && !connected) void this.links.meet({ ...stranger, only: awaited.key })
    else if (this.takesStrangers()) void this.links.meet(stranger)
    else void this.links.visit(stranger)
  }

  private awaitedOn({ usb }: Plugged): KnownBoard | undefined {
    return this.roster.missing(usb).find(({ key }) => key === this.connection.board)
  }

  private checksItself(port: Plugged): boolean {
    const { path, usb, kind, cameAt, fed } = port
    if (this.tried.has(path) || kind === 'usb_jtag') return false
    const waited = this.options.plugin()
      ? Date.now() - Math.max(cameAt, this.startedAt)
      : Number.POSITIVE_INFINITY
    if (kind === 'pitrig') return waited >= PLUGIN_LEARNS_MS
    if (cameAt === 0 || this.roster.missing(usb).length === 0) return false
    return this.awaitedOn(port) !== undefined || (fed === undefined && waited >= PLUGIN_OPENS_MS)
  }

  private publish(): void {
    const snapshot = this.snapshot()
    const text = JSON.stringify(snapshot)
    if (text === this.published) return
    this.published = text
    this.options.onChanged(snapshot)
  }
}
