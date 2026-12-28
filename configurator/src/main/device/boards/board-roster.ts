import { randomUUID } from 'node:crypto'

import { BOARD_NAME_LIMIT } from '../../../shared/boards'
import type { PluginBoard } from '../../../shared/telemetry-bridge'
import { usbIdentity, usbPortKind, type UsbPortKind } from '../../../shared/usb-ports'
import { samePort } from '../serial/port-leases'
import { chipIdOf, type PortRecord } from '../serial/port-registry'
import type { FoundBoard } from './board-directory'
import { boardAt, matchBoards, type PluggedPort } from './board-match'
import {
  pitrigBoardOf,
  type BoardsRecord,
  type KnownBoard,
  type KnownBoardsFile,
  type RefusedPort
} from './known-boards'

export interface Plugged extends PluggedPort {
  record: PortRecord
  kind: UsbPortKind
  cameAt: number
  fed?: PluginBoard
}

export class BoardRoster {
  private readonly stored: BoardsRecord
  private ports: Plugged[] = []
  private looked = false
  private places = new Map<string, KnownBoard>()
  private readonly goneAt = new Map<string, number>()

  constructor(private readonly file: KnownBoardsFile) {
    this.stored = file.read()
  }

  get boards(): readonly KnownBoard[] {
    return this.stored.boards
  }

  get selected(): string | undefined {
    return this.stored.selected
  }

  look(records: readonly PortRecord[], fedBoards: readonly PluginBoard[], now: number): void {
    const before = new Map(this.ports.map((port) => [port.path, port]))
    this.ports = records
      .flatMap((record) => {
        const kind = this.kindOf(record)
        if (record.bluetooth || kind === 'other') return []
        const fed = fedBoards.find(({ path }) => samePort(path, record.path))
        const came = before.get(record.path)
        const cameAt = came?.cameAt ?? (this.looked ? now : 0)
        return [{ ...plugged(record, fed), record, kind, cameAt, ...(fed ? { fed } : {}) }]
      })
      .sort(nativeFirst)
    this.looked = true
    this.settle(now)
  }

  port(path: string | undefined): Plugged | undefined {
    if (path === undefined) return undefined
    return this.ports.find((port) => samePort(port.path, path))
  }

  portOf(key: string | undefined): Plugged | undefined {
    if (key === undefined) return undefined
    return this.ports.find((port) => this.places.get(port.path)?.key === key)
  }

  board(key: string | undefined): KnownBoard | undefined {
    return this.stored.boards.find((board) => board.key === key)
  }

  keyAt(path: string): string | undefined {
    const port = this.port(path)
    return port && this.places.get(port.path)?.key
  }

  gone(key: string): number | undefined {
    return this.goneAt.get(key)
  }

  strangers(): Plugged[] {
    const chips = new Set([...this.places.values()].map(({ chipId }) => chipId))
    return this.ports.filter(
      (port) =>
        !this.places.has(port.path) &&
        !this.isRefused(port) &&
        (port.chipId === undefined || !chips.has(port.chipId))
    )
  }

  missing(usb: string): KnownBoard[] {
    const present = new Set([...this.places.values()].map(({ key }) => key))
    return this.stored.boards.filter((board) => board.usb === usb && !present.has(board.key))
  }

  recognise(found: FoundBoard, preferred: string | undefined, now: number): string {
    const present = new Set(
      [...this.places].flatMap(([path, { key }]) => (samePort(path, found.path) ? [] : [key]))
    )
    const known = boardAt(this.stored.boards, found, present, preferred)
    const { path, usb, board, baudRate, firmware, chipId } = found
    const facts = { path, usb, board, baudRate, seenAt: now, firmware, chipId: chipId ?? known?.chipId }
    for (const other of this.stored.boards) {
      if (other !== known && samePort(other.path, path)) other.path = ''
    }
    const key = known?.key ?? randomUUID()
    if (known) Object.assign(known, facts)
    else this.stored.boards.push({ key, ...facts })
    this.stored.refused = this.stored.refused.filter((port) => !samePort(port.path, path))
    this.settle(now)
    this.save()
    return key
  }

  noteFirmware(key: string | undefined, firmware: string): void {
    const board = this.board(key)
    if (!board || board.firmware === firmware) return
    board.firmware = firmware
    this.save()
  }

  select(key: string | undefined): void {
    if (key === undefined || this.stored.selected === key || !this.board(key)) return
    this.stored.selected = key
    this.save()
  }

  rename(key: string, name: string): void {
    const board = this.board(key)
    if (!board) return
    const trimmed = name.trim().slice(0, BOARD_NAME_LIMIT).trim()
    if (trimmed === '') delete board.name
    else board.name = trimmed
    this.save()
  }

  refuse({ path, usb }: RefusedPort): void {
    if (this.isRefused({ path, usb })) return
    this.stored.refused.push({ path, usb })
    this.save()
  }

  private kindOf({ path, summary }: PortRecord): UsbPortKind {
    const kind = usbPortKind(summary)
    if (kind !== 'other') return kind
    const usb = usbIdentity(summary)
    const answered = this.stored.boards.some((board) => board.usb === usb && samePort(board.path, path))
    return answered ? 'bridge' : kind
  }

  private isRefused(port: RefusedPort): boolean {
    return this.stored.refused.some(({ path, usb }) => samePort(path, port.path) && usb === port.usb)
  }

  private settle(now: number): void {
    const before = [...this.places.values()].map(({ key }) => key)
    let changed = this.forgetUnplugged()
    this.places = matchBoards(this.stored.boards, this.ports)
    for (const port of this.ports) {
      const known = this.places.get(port.path) ?? this.learn(port, now)
      if (!known) continue
      changed = note(known, port) || changed
      this.places.set(port.path, known)
      this.goneAt.delete(known.key)
    }
    const present = new Set([...this.places.values()].map(({ key }) => key))
    for (const key of before) if (!present.has(key)) this.goneAt.set(key, now)
    if (changed) this.save()
  }

  private forgetUnplugged(): boolean {
    const refused = this.stored.refused.filter(({ path, usb }) => this.port(path)?.usb === usb)
    const changed = refused.length !== this.stored.refused.length
    this.stored.refused = refused
    return changed
  }

  private learn(port: Plugged, now: number): KnownBoard | undefined {
    if (port.board === undefined || port.fed === undefined) return undefined
    const known: KnownBoard = {
      key: randomUUID(),
      board: port.board,
      usb: port.usb,
      path: '',
      baudRate: port.fed.baudRate,
      seenAt: now
    }
    this.stored.boards.push(known)
    return known
  }

  private save(): void {
    this.file.write(this.stored)
  }
}

function plugged(record: PortRecord, fed: PluginBoard | undefined): PluggedPort {
  const board = pitrigBoardOf(fed?.board)
  const chipId = chipIdOf(record.summary) ?? fed?.chipId
  return {
    path: record.path,
    usb: usbIdentity(record.summary),
    ...(board === undefined ? {} : { board }),
    ...(chipId === undefined ? {} : { chipId })
  }
}

function nativeFirst(left: Plugged, right: Plugged): number {
  return Number(right.kind === 'pitrig') - Number(left.kind === 'pitrig')
}

function note(known: KnownBoard, { path, usb, chipId, fed }: Plugged): boolean {
  const next = {
    path,
    usb: fed?.board ? usb : known.usb,
    chipId: chipId ?? known.chipId,
    baudRate: fed?.board ? fed.baudRate : known.baudRate,
    firmware: fed?.firmware ?? known.firmware
  }
  const changed = (Object.keys(next) as (keyof typeof next)[]).some((key) => known[key] !== next[key])
  if (changed) Object.assign(known, next)
  return changed
}
