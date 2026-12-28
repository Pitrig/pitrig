import type { DeviceResult, DeviceState, PitrigBoardId } from './device'

export const BOARDS_GET_CHANNEL = 'boards:get' as const
export const BOARDS_CHANGED_CHANNEL = 'boards:changed' as const
export const BOARDS_SELECT_CHANNEL = 'boards:select' as const
export const BOARDS_RENAME_CHANNEL = 'boards:rename' as const
export const BOARDS_WORK_CHANNEL = 'boards:work' as const

export const BOARD_NAME_LIMIT = 24
export const UNPLUGGED_TAB_MS = 10_000

const BOARD_KEY = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const PORT_KEY = 'port:'
const MAXIMUM_KEY_LENGTH = 256

export interface BoardEntry {
  key: string
  board?: PitrigBoardId
  name?: string
  path?: string
  goneAt?: number
  fed: boolean
  safeMode: boolean
  firmware?: string
  checking: boolean
  restartsOnOpen: boolean
}

export interface BoardsSnapshot {
  boards: BoardEntry[]
  waitsForGame: boolean
}

export interface BoardSelectRequest {
  key?: string
}

export interface BoardRenameRequest {
  key: string
  name: string
}

export interface BoardWorkReport {
  offline?: PitrigBoardId
}

export interface BoardsApi {
  get: () => Promise<BoardsSnapshot>
  select: (request: BoardSelectRequest) => Promise<DeviceResult<DeviceState>>
  rename: (request: BoardRenameRequest) => Promise<void>
  reportWork: (report: BoardWorkReport) => Promise<void>
  onChanged: (listener: (snapshot: BoardsSnapshot) => void) => () => void
}

export function isBoardKey(value: unknown): value is string {
  return typeof value === 'string' && BOARD_KEY.test(value)
}

export function portKey(path: string): string {
  return `${PORT_KEY}${path}`
}

export function isPortKey(value: unknown): value is string {
  return (
    typeof value === 'string' && value.startsWith(PORT_KEY) && value.length <= MAXIMUM_KEY_LENGTH
  )
}
