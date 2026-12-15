import { BOARD_PROFILES, type PitrigBoardId } from './device'

const BOARD_INPUT_PREFIX = 'board:'
const BOARD_KEY = /^board:key(\d+)$/

export function boardKeyId(key: number): string {
  return `${BOARD_INPUT_PREFIX}key${key}`
}

export function boardKeyOf(id: string | undefined): number | undefined {
  const match = id === undefined ? null : BOARD_KEY.exec(id)
  return match ? Number(match[1]) : undefined
}

export function isBoardInput(id: unknown): boolean {
  return typeof id === 'string' && id.startsWith(BOARD_INPUT_PREFIX)
}

export function boardKeyCount(board: string | undefined): number {
  return board ? (BOARD_PROFILES[board as PitrigBoardId]?.keys ?? 0) : 0
}
