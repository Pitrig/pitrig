import type { BoardEntry } from '@shared/boards'
import type { DeviceActivity, DeviceStatus } from '@shared/device'
import { t } from '@shared/ui-text'

export type BoardTone = 'editing' | 'busy' | 'gone' | 'unknown' | 'warning' | 'quiet'

export interface BoardLine {
  tone: BoardTone
  text: string
}

export interface BoardLinkState {
  status: DeviceStatus
  activity?: DeviceActivity
  percent?: number
  safeMode: boolean
}

export function lineOfSelected(
  entry: BoardEntry | undefined,
  { status, activity, percent, safeMode }: BoardLinkState
): BoardLine {
  if (activity === 'save') return busy(savingText(percent))
  if (activity === 'update') return busy(updatingText(percent))
  if (status === 'connected') {
    return safeMode ? inSafeMode() : { tone: 'editing', text: t('boards.state.editing') }
  }
  if (activity === 'install' && entry) return lineOf(entry)
  if (entry?.checking) return busy(t('boards.state.starting'))
  if (entry?.path === undefined) return unplugged()
  if (status === 'error') return { tone: 'warning', text: t('boards.state.silent') }
  const starts = activity === 'restart' || entry.restartsOnOpen
  return busy(starts ? t('boards.state.starting') : t('boards.state.connecting'))
}

export function lineOf(entry: BoardEntry): BoardLine {
  if (entry.board === undefined) {
    const text = entry.checking ? t('boards.state.checking') : t('boards.state.newDevice')
    return { tone: 'unknown', text }
  }
  if (entry.checking) return busy(t('boards.state.starting'))
  if (entry.path === undefined) return unplugged()
  if (entry.safeMode) return inSafeMode()
  return { tone: 'quiet', text: entry.fed ? t('boards.state.fed') : t('boards.state.connected') }
}

export function withoutBoard(): BoardLine {
  return { tone: 'quiet', text: t('boards.state.noBoard') }
}

export function unplugged(): BoardLine {
  return { tone: 'gone', text: t('boards.state.unplugged') }
}

function inSafeMode(): BoardLine {
  return { tone: 'warning', text: t('boards.state.safeMode') }
}

function busy(text: string): BoardLine {
  return { tone: 'busy', text }
}

function savingText(percent: number | undefined): string {
  return percent === undefined
    ? t('boards.state.saving')
    : t('boards.state.savingPercent', { percent })
}

function updatingText(percent: number | undefined): string {
  return percent === undefined
    ? t('boards.state.updating')
    : t('boards.state.updatingPercent', { percent })
}
