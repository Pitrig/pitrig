import { CONTROL_PREFIX } from '@shared/control-protocol'
import { t } from '@shared/ui-text'

const FRAGMENT = new RegExp(`${CONTROL_PREFIX}(?:ERR:)?([a-z_]+)(?::\\S*)?`, 'i')
const PREFIXES = new RegExp(`${CONTROL_PREFIX}(?:ERR:)?`, 'gi')
const BARE = /^[a-z_]+$/

const GROUPS: Record<string, Group> = {
  busy: 'busy',
  storage: 'storage',
  storage_failure: 'storage',
  unsupported: 'unsupported',
  unknown_command: 'unsupported',
  unknown_document: 'unsupported',
  timeout: 'link',
  frame_crc: 'link',
  sequence: 'link',
  protocol_overrun: 'link',
  invalid_frame: 'link',
  malformed: 'rejected'
}

const GROUPS_KEYS = {
  busy: 'notices.saveError.busy',
  storage: 'notices.saveError.storage',
  unsupported: 'notices.saveError.unsupported',
  link: 'notices.saveError.link',
  rejected: 'notices.saveError.rejected'
} as const

type Group = keyof typeof GROUPS_KEYS

function groupOf(token: string): Group | undefined {
  const lower = token.toLowerCase()
  if (lower.startsWith('invalid_')) return 'rejected'
  return GROUPS[lower]
}

export function saveErrorText(message: string): string {
  const text = message.trim()
  const token = FRAGMENT.exec(text)?.[1] ?? (BARE.test(text) ? text : undefined)
  const group = token ? groupOf(token) : undefined
  if (group) return t(GROUPS_KEYS[group])
  return text.replace(PREFIXES, '')
}
