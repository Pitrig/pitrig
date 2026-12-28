import { existsSync, readFileSync, renameSync } from 'node:fs'

import { BOARD_NAME_LIMIT, isBoardKey } from '../../../shared/boards'
import { PITRIG_BOARD_IDS, type PitrigBoardId } from '../../../shared/device'
import { writeFileAtomic } from '../../write-file-atomic'

const FILE_VERSION = 1

export interface KnownBoard {
  key: string
  board: PitrigBoardId
  usb: string
  path: string
  baudRate: number
  seenAt: number
  chipId?: string
  firmware?: string
  name?: string
}

export interface RefusedPort {
  path: string
  usb: string
}

export interface BoardsRecord {
  selected?: string
  boards: KnownBoard[]
  refused: RefusedPort[]
}

export class KnownBoardsFile {
  private writing: Promise<void> = Promise.resolve()

  constructor(private readonly path: string) {}

  read(): BoardsRecord {
    try {
      return recordOf(JSON.parse(readFileSync(this.path, 'utf8')))
    } catch (error) {
      if (existsSync(this.path)) this.setAside(error)
      return { boards: [], refused: [] }
    }
  }

  write(record: BoardsRecord): void {
    const text = `${JSON.stringify({ version: FILE_VERSION, ...record }, null, 2)}\n`
    this.writing = this.writing
      .then(() => writeFileAtomic(this.path, text))
      .catch((error: unknown) => console.error('[boards] could not keep the list of boards', error))
  }

  settled(): Promise<void> {
    return this.writing
  }

  private setAside(reason: unknown): void {
    console.error('[boards] the list of boards is not readable', reason)
    try {
      renameSync(this.path, this.path.replace(/\.json$/, '.unreadable.json'))
    } catch (error) {
      console.error('[boards] could not set the list of boards aside', error)
    }
  }
}

export function pitrigBoardOf(value: unknown): PitrigBoardId | undefined {
  return PITRIG_BOARD_IDS.find((board) => board === value)
}

function recordOf(value: unknown): BoardsRecord {
  const stored = objectOf(value)
  const boards = listOf(stored.boards).flatMap(knownBoardOf)
  const refused = listOf(stored.refused).flatMap(({ path, usb }) =>
    isText(path) && isText(usb) ? [{ path, usb }] : []
  )
  const selected = boards.find(({ key }) => key === stored.selected)?.key
  return { ...(selected === undefined ? {} : { selected }), boards, refused }
}

function knownBoardOf(stored: Record<string, unknown>): KnownBoard[] {
  const { key, usb, path, baudRate, seenAt, chipId, firmware, name } = stored
  const board = pitrigBoardOf(stored.board)
  if (!isBoardKey(key) || board === undefined || !isText(usb)) return []
  if (typeof path !== 'string' || !isCount(baudRate) || !isCount(seenAt)) return []
  return [
    {
      key,
      board,
      usb,
      path,
      baudRate,
      seenAt,
      ...(isText(chipId) ? { chipId } : {}),
      ...(isText(firmware) ? { firmware } : {}),
      ...(isText(name) ? { name: name.slice(0, BOARD_NAME_LIMIT) } : {})
    }
  ]
}

function objectOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function listOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(objectOf) : []
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== ''
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
