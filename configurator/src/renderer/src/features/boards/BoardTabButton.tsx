import { useEffect, useRef, useState } from 'react'

import { BOARD_NAME_LIMIT } from '@shared/boards'
import { t } from '@shared/ui-text'
import { useConnectionStore } from '@/features/device/connection-store'
import { cn } from '@/lib/utils'
import type { BoardTone } from './board-state'
import type { BoardTab } from './board-tabs'
import { selectBoard } from './select-board'

const SECOND_CLICK_MS = 220

const FRAMES: Partial<Record<BoardTone, string>> = {
  gone: 'border-dashed border-white/20',
  unknown: 'border-dashed border-amber-400/45'
}

const LINES: Partial<Record<BoardTone, string>> = {
  editing: 'text-emerald-300',
  busy: 'text-sky-300 motion-safe:animate-pulse',
  unknown: 'text-amber-300',
  warning: 'text-amber-300'
}

function frameOf({ selected, tone }: BoardTab): string {
  return cn(
    'grid h-11 flex-none grid-cols-[auto_auto_auto] content-center items-center gap-x-[7px] rounded-lg border border-transparent px-3 text-left leading-tight',
    selected ? 'border-white/20 bg-muted' : 'enabled:hover:bg-white/5',
    FRAMES[tone]
  )
}

function choose({ owner, selected }: BoardTab): void {
  const { status } = useConnectionStore.getState()
  if (!selected || (owner !== undefined && status === 'error')) void selectBoard(owner)
}

export function BoardTabButton({
  tab,
  disabled
}: {
  tab: BoardTab
  disabled: boolean
}): React.JSX.Element {
  const [renaming, setRenaming] = useState(false)
  const secondClick = useRef(0)
  useEffect(() => () => window.clearTimeout(secondClick.current), [])
  const { title, automaticTitle, tone, text, port, selected, unsaved, updatable } = tab
  const line = (
    <span className={cn('col-span-full whitespace-nowrap text-[11.5px]', LINES[tone] ?? 'text-muted-foreground')}>
      {text}
    </span>
  )

  if (renaming) {
    return (
      <div className={frameOf(tab)}>
        <BoardNameField tab={tab} onDone={() => setRenaming(false)} />
        {line}
      </div>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      title={port}
      className={cn(
        frameOf(tab),
        'outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-45'
      )}
      onClick={({ detail }) => {
        window.clearTimeout(secondClick.current)
        if (detail > 1) return
        if (detail === 0 || automaticTitle === undefined) choose(tab)
        else secondClick.current = window.setTimeout(() => choose(tab), SECOND_CLICK_MS)
      }}
      onDoubleClick={() => {
        window.clearTimeout(secondClick.current)
        if (automaticTitle !== undefined) setRenaming(true)
      }}
    >
      <b
        className={cn(
          'whitespace-nowrap text-[13px] font-semibold',
          tone === 'gone' && 'text-muted-foreground'
        )}
      >
        {title}
      </b>
      {unsaved ? <UnsavedMark /> : null}
      {updatable ? <UpdateMark /> : null}
      {line}
    </button>
  )
}

function UnsavedMark(): React.JSX.Element {
  const label = t('boards.tabs.unsaved')
  return (
    <span role="img" aria-label={label} title={label} className="size-[7px] rounded-full bg-sky-400" />
  )
}

function UpdateMark(): React.JSX.Element {
  const label = t('boards.tabs.updatable')
  return (
    <span role="img" aria-label={label} title={label} className="text-[13px] font-bold text-emerald-300">
      ↑
    </span>
  )
}

function BoardNameField({
  tab: { owner, title, automaticTitle },
  onDone
}: {
  tab: BoardTab
  onDone: () => void
}): React.JSX.Element {
  const field = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => field.current?.select(), [])

  const finish = (typed: string | undefined): void => {
    if (done.current) return
    done.current = true
    const name = typed?.trim()
    if (owner !== undefined && name !== undefined && name !== title) {
      void window.pitrig.boards.rename({ key: owner, name: name === automaticTitle ? '' : name })
    }
    onDone()
  }

  return (
    <input
      ref={field}
      aria-label={t('boards.tabs.name')}
      className="col-span-full h-5 w-30 rounded border border-white/30 bg-black px-1 text-[13px] text-white outline-none"
      defaultValue={title}
      maxLength={BOARD_NAME_LIMIT}
      onBlur={(event) => finish(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish(event.currentTarget.value)
        if (event.key === 'Escape') finish(undefined)
      }}
    />
  )
}
