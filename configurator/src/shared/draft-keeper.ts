import { isBoardKey } from './boards'
import type { DeviceConfiguration } from './device'

export const DRAFT_KEEPER_KEEP_CHANNEL = 'draft-keeper:keep' as const
export const DRAFT_KEEPER_KEEP_NOW_CHANNEL = 'draft-keeper:keep-now' as const
export const DRAFT_KEEPER_READ_CHANNEL = 'draft-keeper:read' as const
export const DRAFT_KEEPER_OPENING_CHANNEL = 'draft-keeper:opening' as const
export const DRAFT_KEEPER_CLEAR_CHANNEL = 'draft-keeper:clear' as const
export const DRAFT_KEEPER_UNREADABLE_CHANNEL = 'draft-keeper:unreadable' as const
export const DRAFT_KEEPER_SURVIVED_CHANNEL = 'draft-keeper:survived' as const

export const DRAFT_RECOVERY_FILE = 'draft-recovery.json'
export const BOARD_DRAFTS_FOLDER = 'board-drafts'
export const DRAFT_RECOVERY_VERSION = 1

export type DraftOwner = string | undefined

export interface KeptDraftRequest {
  board?: DraftOwner
  configuration: DeviceConfiguration
  fileName?: string
  settings?: unknown
  seen?: string
}

export interface KeptDraft {
  version: typeof DRAFT_RECOVERY_VERSION
  savedAt: string
  fileName?: string
  configuration: unknown
  settings?: unknown
  seen?: string
}

export interface UnreadableDraft {
  kind: 'unreadable'
  setAside: boolean
  path: string
}

export interface ReadDraft {
  kind: 'draft'
  draft: KeptDraft
  tries: number
}

export interface KeptWork {
  board?: DraftOwner
  read: ReadDraft | UnreadableDraft
}

export interface DraftKeeperApi {
  keep: (request: KeptDraftRequest) => Promise<boolean>
  keepNow: (request: KeptDraftRequest) => boolean
  read: () => Promise<KeptWork[]>
  opening: (board: DraftOwner) => void
  clear: (board: DraftOwner) => Promise<void>
  markUnreadable: (board: DraftOwner) => Promise<UnreadableDraft>
  survived: (board: DraftOwner) => void
}

export function isDraftOwner(value: unknown): value is DraftOwner {
  return value === undefined || isBoardKey(value)
}

export function isKeptDraftRequest(value: unknown): value is KeptDraftRequest {
  if (typeof value !== 'object' || value === null) return false
  const { board, configuration, fileName, seen } = value as Partial<KeptDraftRequest>
  if (typeof configuration !== 'object' || configuration === null) return false
  return isDraftOwner(board) && isOptionalText(fileName) && isOptionalText(seen)
}

export function isOptionalText(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string'
}
