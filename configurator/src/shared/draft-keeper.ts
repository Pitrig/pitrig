import type { DeviceConfiguration } from './device'

export const DRAFT_KEEPER_KEEP_CHANNEL = 'draft-keeper:keep' as const
export const DRAFT_KEEPER_KEEP_NOW_CHANNEL = 'draft-keeper:keep-now' as const
export const DRAFT_KEEPER_READ_CHANNEL = 'draft-keeper:read' as const
export const DRAFT_KEEPER_CLEAR_CHANNEL = 'draft-keeper:clear' as const
export const DRAFT_KEEPER_UNREADABLE_CHANNEL = 'draft-keeper:unreadable' as const
export const DRAFT_KEEPER_SURVIVED_CHANNEL = 'draft-keeper:survived' as const

export const DRAFT_RECOVERY_FILE = 'draft-recovery.json'
export const DRAFT_RECOVERY_UNREADABLE_FILE = 'draft-recovery.unreadable.json'
export const DRAFT_RECOVERY_TRIES_FILE = 'draft-recovery.tries'
export const DRAFT_RECOVERY_VERSION = 1

export interface KeptDraftRequest {
  configuration: DeviceConfiguration
  fileName?: string
  settings?: unknown
}

export interface KeptDraft {
  version: typeof DRAFT_RECOVERY_VERSION
  savedAt: string
  fileName?: string
  configuration: unknown
  settings?: unknown
}

export interface UnreadableDraft {
  kind: 'unreadable'
  setAside: boolean
  path: string
}

export type DraftKeeperRead =
  | { kind: 'none' }
  | { kind: 'draft'; draft: KeptDraft; tries: number }
  | UnreadableDraft

export interface DraftKeeperApi {
  keep: (request: KeptDraftRequest) => Promise<boolean>
  keepNow: (request: KeptDraftRequest) => boolean
  read: () => Promise<DraftKeeperRead>
  clear: () => Promise<void>
  markUnreadable: () => Promise<UnreadableDraft>
  survived: () => void
}

export function isKeptDraftRequest(value: unknown): value is KeptDraftRequest {
  if (typeof value !== 'object' || value === null) return false
  const { configuration, fileName } = value as Partial<KeptDraftRequest>
  if (typeof configuration !== 'object' || configuration === null) return false
  return fileName === undefined || typeof fileName === 'string'
}
