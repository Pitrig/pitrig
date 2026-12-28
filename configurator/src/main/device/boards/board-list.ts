import { portKey, type BoardEntry, type BoardsSnapshot } from '../../../shared/boards'
import type { DeviceState } from '../../../shared/device'
import { USB_BRIDGE_IDENTITIES } from '../../../shared/usb-ports'
import type { BoardRoster, Plugged } from './board-roster'
import type { KnownBoard } from './known-boards'

export interface BoardsView {
  roster: BoardRoster
  state: DeviceState
  playing: boolean
  checking: ReadonlyMap<string, string | undefined>
  tried: ReadonlySet<string>
}

export function listBoards(view: BoardsView): BoardsSnapshot {
  const { roster, state, playing } = view
  const boards = [
    ...roster.boards.map((known) => knownEntry(known, view)),
    ...roster.strangers().flatMap((port) => strangerEntry(port, view))
  ]
  const plugged = boards.some(({ path }) => path !== undefined)
  return { boards, waitsForGame: state.board === undefined && playing && plugged }
}

function knownEntry(known: KnownBoard, { roster, state, checking }: BoardsView): BoardEntry {
  const { key, board, name, usb, firmware } = known
  const port = roster.portOf(key)
  const goneAt = roster.gone(key)
  const session = key === state.board ? state.session : undefined
  return {
    key,
    board,
    ...(name === undefined ? {} : { name }),
    ...(port ? { path: port.path } : {}),
    ...(!port && goneAt !== undefined ? { goneAt } : {}),
    fed: Boolean(port?.fed?.board) && session === undefined,
    safeMode: session ? session.info.health?.safeMode === true : port?.fed?.safeMode === true,
    ...(firmware === undefined ? {} : { firmware }),
    checking: [...checking.values()].includes(key),
    restartsOnOpen: port ? port.kind === 'bridge' : USB_BRIDGE_IDENTITIES.includes(usb)
  }
}

function strangerEntry({ path, kind }: Plugged, { checking, tried }: BoardsView): BoardEntry[] {
  const checked = checking.has(path)
  const moved = checking.get(path) !== undefined
  if (moved || (kind === 'pitrig' && !checked && !tried.has(path))) return []
  const restartsOnOpen = kind === 'bridge'
  return [{ key: portKey(path), path, fed: false, safeMode: false, checking: checked, restartsOnOpen }]
}
