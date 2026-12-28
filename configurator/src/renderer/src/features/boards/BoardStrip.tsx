import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

import { t } from '@shared/ui-text'
import { useConnectionStore } from '@/features/device/connection-store'
import { useConnectionNotices } from '@/features/device/use-connection-notices'
import { useFirstInstallStore } from '@/features/firmware-update/first-install/first-install-store'
import { AddBoardMenu } from './AddBoardMenu'
import { BoardTabButton } from './BoardTabButton'
import { useBoardsLocked } from './board-link'
import type { BoardTab } from './board-tabs'
import { useBoardsStore } from './boards-store'
import { returnToBoard, selectAgain } from './select-board'
import { useBoardTabs } from './use-board-tabs'

export function BoardStrip({ children }: { children?: ReactNode }): React.JSX.Element {
  const ready = useBoardsStore((state) => state.ready)
  const known = useBoardTabs()
  const locked = useBoardsLocked()
  const tabs = ready ? known : []
  const row = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useNarrowRow(row, list, known)
  useSelectedInView(list)
  useConnectionNotices(selectAgain)
  useReturnAfterInstall()

  return (
    <div ref={row} className="group/boards flex min-w-0 flex-1 items-center gap-3.5">
      <div
        ref={list}
        role="group"
        aria-label={t('boards.tabs.label')}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]"
        onWheel={(event) => {
          if (event.deltaX === 0) event.currentTarget.scrollLeft += event.deltaY
        }}
      >
        {tabs.map((tab) => (
          <BoardTabButton key={tab.owner ?? ''} tab={tab} disabled={locked && !tab.selected} />
        ))}
        {ready && tabs.length === 0 ? (
          <span className="truncate text-[13px] text-muted-foreground">{t('boards.tabs.none')}</span>
        ) : null}
      </div>
      {children}
      <AddBoardMenu disabled={locked} />
    </div>
  )
}

function useNarrowRow(
  row: RefObject<HTMLElement | null>,
  list: RefObject<HTMLElement | null>,
  tabs: readonly BoardTab[]
): void {
  useLayoutEffect(() => {
    const [outer, inner] = [row.current, list.current]
    if (!outer || !inner) return undefined
    const fit = (): void => {
      outer.removeAttribute('data-narrow')
      outer.toggleAttribute('data-narrow', inner.scrollWidth > inner.clientWidth + 1)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(outer)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [row, list, tabs])
}

function useSelectedInView(list: RefObject<HTMLElement | null>): void {
  const selected = useConnectionStore((state) => state.board)
  useEffect(() => {
    const tab = list.current?.querySelector('[aria-pressed="true"]')
    tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [list, selected])
}

function useReturnAfterInstall(): void {
  useEffect(() => {
    let before: string | undefined
    return useFirstInstallStore.subscribe(({ open }, { open: wasOpen }) => {
      if (open === wasOpen) return
      if (open) before = useConnectionStore.getState().board
      else returnToBoard(before)
    })
  }, [])
}
