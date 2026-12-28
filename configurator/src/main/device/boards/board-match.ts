import type { PitrigBoardId } from '../../../shared/device'
import { PITRIG_USB_IDENTITY } from '../../../shared/usb-ports'
import { samePort } from '../serial/port-leases'
import type { KnownBoard } from './known-boards'

export interface PluggedPort {
  path: string
  usb: string
  board?: PitrigBoardId
  chipId?: string
}

type Fits = (known: KnownBoard, port: PluggedPort) => boolean

const agrees: Fits = (known, port) =>
  (port.board === undefined || port.board === known.board) &&
  (port.chipId === undefined || known.chipId === undefined || port.chipId === known.chipId)

const sameUsb: Fits = (known, port) => known.usb === port.usb
const sameChip: Fits = (known, port) => port.chipId !== undefined && port.chipId === known.chipId
const sameChipAnswering: Fits = (known, port) =>
  sameChip(known, port) &&
  (sameUsb(known, port) || port.board !== undefined || port.usb === PITRIG_USB_IDENTITY)
const samePlace: Fits = (known, port) => sameUsb(known, port) && samePort(known.path, port.path)
const sameModel: Fits = (known, port) => sameUsb(known, port) && port.board !== undefined

export function matchBoards(
  boards: readonly KnownBoard[],
  ports: readonly PluggedPort[]
): Map<string, KnownBoard> {
  const matched = new Map<string, KnownBoard>()
  const taken = new Set<string>()
  for (const fits of [sameChipAnswering, samePlace, sameModel]) {
    for (const port of ports) {
      if (matched.has(port.path)) continue
      const known = latest(
        boards.filter((board) => !taken.has(board.key) && agrees(board, port) && fits(board, port))
      )
      if (!known) continue
      matched.set(port.path, known)
      taken.add(known.key)
    }
  }
  return matched
}

export function boardAt(
  boards: readonly KnownBoard[],
  port: PluggedPort,
  plugged: ReadonlySet<string>,
  preferred: string | undefined
): KnownBoard | undefined {
  const possible = boards.filter((board) => sameUsb(board, port) && agrees(board, port))
  const missing = possible.filter((board) => !plugged.has(board.key))
  return (
    boards.find((board) => sameChip(board, port) && board.board === port.board) ??
    latest(possible.filter((board) => samePlace(board, port))) ??
    missing.find(({ key }) => key === preferred) ??
    latest(missing)
  )
}

function latest(boards: readonly KnownBoard[]): KnownBoard | undefined {
  return [...boards].sort((left, right) => right.seenAt - left.seenAt)[0]
}
