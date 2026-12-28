import { useEffect, useState } from 'react'

import { t } from '@shared/ui-text'
import { boardReturns, useConnectionStore } from '@/features/device/connection-store'
import { cn } from '@/lib/utils'
import { useBoardLink } from './board-link'
import type { BoardLinkState } from './board-state'
import { useBoardsStore } from './boards-store'

const WELCOME_MS = 10_000

const TONES = { good: 'text-emerald-300', warning: 'text-amber-300' }

type Welcome = 'connected' | 'returned'

interface FooterLine {
  text: string
  tone?: keyof typeof TONES
}

export function BoardFooter(): React.JSX.Element {
  const { text, tone } = useFooterLine()
  return (
    <span role="status" className={cn(tone && TONES[tone])}>
      {text}
    </span>
  )
}

function useFooterLine(): FooterLine {
  const link = useBoardLink()
  const welcome = useWelcome()
  const waitsForGame = useBoardsStore((state) => state.waitsForGame)
  const selected = useConnectionStore((state) => state.board)
  const entry = useBoardsStore(({ boards }) => boards.find(({ key }) => key === selected))
  if (link.activity === 'update') return { text: updatingLine(link) }
  if (link.status === 'connected') return welcomeLine(welcome)
  if (selected !== undefined && link.activity !== 'install') {
    if (entry?.path === undefined && !entry?.checking) {
      return { text: t('boards.footer.unplugged'), tone: 'warning' }
    }
    if (link.activity === 'restart') return { text: t('firmware.boardUpdate.restarting') }
    if (link.status !== 'error') {
      return { text: entry.restartsOnOpen ? t('boards.footer.starting') : t('boards.footer.connecting') }
    }
  }
  return { text: waitsForGame ? t('boards.footer.waitsForGame') : t('app.app.applicationReady') }
}

function updatingLine({ percent }: BoardLinkState): string {
  return percent === undefined
    ? t('boards.footer.updating')
    : t('boards.footer.updatingPercent', { percent })
}

function welcomeLine(welcome: Welcome | undefined): FooterLine {
  if (welcome === undefined) return { text: t('app.app.applicationReady') }
  const text = welcome === 'returned' ? t('boards.footer.returned') : t('boards.footer.connected')
  return { text, tone: 'good' }
}

function useWelcome(): Welcome | undefined {
  const [welcome, setWelcome] = useState<Welcome>()
  useEffect(() => {
    const { status, board } = useConnectionStore.getState()
    let last = status === 'connected' ? board : undefined
    let timer = 0
    const stop = useConnectionStore.subscribe((state, before) => {
      const connected = state.status === 'connected'
      if (connected === (before.status === 'connected')) return
      window.clearTimeout(timer)
      if (!connected || boardReturns(state.activity)) {
        setWelcome(undefined)
        return
      }
      setWelcome(last !== undefined && last === state.board ? 'returned' : 'connected')
      last = state.board
      timer = window.setTimeout(() => setWelcome(undefined), WELCOME_MS)
    })
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [])
  return welcome
}
