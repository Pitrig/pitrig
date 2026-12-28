import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { useFocusPopover } from '@/components/ui/use-focus-popover'
import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import { NoticeLine } from './NoticeLine'
import { useNoticeStore, type Notice } from './notice-store'
import { useNoticeLifetime } from './use-notice-lifetime'

function progressFirst(notices: readonly Notice[]): Notice[] {
  const running = notices.filter(({ kind }) => kind === 'progress')
  return [...running, ...notices.filter(({ kind }) => kind !== 'progress')]
}

export function NoticeBar({ fallback }: { fallback: ReactNode }): React.JSX.Element {
  const notices = useNoticeStore((state) => state.notices)
  const [paused, setPaused] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  useNoticeLifetime(notices, paused)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const element = bar.current
      if (!element) return
      setPaused(element.matches(':hover') || element.contains(document.activeElement))
    })
    return () => cancelAnimationFrame(frame)
  }, [notices])
  const sorted = useMemo(() => progressFirst(notices), [notices])
  const [first, ...others] = sorted
  const percent = sorted.find((notice) => notice.percent !== undefined)?.percent

  return (
    <div
      ref={bar}
      className="flex h-full min-w-0 flex-1 items-center gap-2"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
      }}
    >
      {percent !== undefined ? (
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 h-0.5 bg-sky-500 transition-[width]"
          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
        />
      ) : null}
      {first ? <NoticeLine key={first.source} notice={first} /> : null}
      <span className={cn('min-w-0 truncate', first && 'hidden')}>{fallback}</span>
      {others.length > 0 ? <MoreNotices count={others.length} /> : null}
    </div>
  )
}

function MoreNotices({ count }: { count: number }): React.JSX.Element {
  const notices = useNoticeStore((state) => state.notices)
  const { open, setOpen, trigger, popover, anchor } = useFocusPopover(448)
  const sorted = progressFirst(notices)
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t('notices.moreCount', { count })}
        title={t('notices.moreCount', { count })}
        className="h-7 min-w-7 flex-none rounded-md border px-1.5 hover:bg-muted"
        onClick={() => setOpen(!open)}
      >
        +{count}
      </button>
      {open && anchor ? (
        <div
          ref={popover}
          className="fixed z-50 w-[28rem] space-y-2 overflow-auto rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-xl"
          style={{ left: anchor.left, bottom: anchor.bottom, maxHeight: anchor.maxHeight }}
        >
          {sorted.map((notice) => (
            <div key={notice.source} className="flex items-start">
              <NoticeLine notice={notice} wrap />
            </div>
          ))}
        </div>
      ) : null}
    </>
  )
}
