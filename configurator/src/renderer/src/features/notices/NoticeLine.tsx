import { CircleAlert, CircleCheck, Info, LoaderCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFocusPopover } from '@/components/ui/use-focus-popover'
import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import { dismissNotice, type Notice, type NoticeKind } from './notice-store'

const KINDS: Record<NoticeKind, { icon: typeof Info; tone: string }> = {
  error: { icon: CircleAlert, tone: 'text-red-300' },
  progress: { icon: LoaderCircle, tone: 'text-sky-300' },
  info: { icon: Info, tone: 'text-zinc-300' },
  success: { icon: CircleCheck, tone: 'text-emerald-300' }
}

const POPOVER_WIDTH = 384

export function NoticeLine({
  notice,
  wrap = false
}: {
  notice: Notice
  wrap?: boolean
}): React.JSX.Element {
  const { icon: Icon, tone } = KINDS[notice.kind]
  return (
    <div
      role={notice.kind === 'error' ? 'alert' : 'status'}
      className={cn('flex min-w-0 flex-1 items-center gap-2 text-xs', tone)}
    >
      <Icon
        aria-hidden="true"
        className={cn('size-4 flex-none', notice.kind === 'progress' && 'animate-spin')}
      />
      {wrap ? <FullText notice={notice} /> : <CutText notice={notice} />}
      {notice.actions?.slice(0, 2).map((action) => (
        <Button
          key={action.label}
          className="h-7 flex-none"
          variant={action.primary ? 'default' : 'outline'}
          onClick={action.run}
        >
          {action.label}
        </Button>
      ))}
      {notice.kind === 'error' || notice.kind === 'info' ? (
        <button
          type="button"
          aria-label={t('notices.dismiss')}
          title={t('notices.dismiss')}
          className="flex size-7 flex-none items-center justify-center rounded-md hover:bg-muted"
          onClick={() => dismissNotice(notice)}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  )
}

function FullText({ notice }: { notice: Notice }): React.JSX.Element {
  return (
    <span className="min-w-0 flex-1 whitespace-normal break-words">
      <b className="font-semibold">{notice.title}</b>
      {notice.detail ? <span className="text-muted-foreground"> {notice.detail}</span> : null}
    </span>
  )
}

function CutText({ notice }: { notice: Notice }): React.JSX.Element {
  const { open, setOpen, trigger, popover, anchor } = useFocusPopover(POPOVER_WIDTH)
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="block h-7 min-w-0 flex-1 truncate text-left"
        onClick={() => {
          const element = trigger.current
          if (element && element.scrollWidth > element.clientWidth) setOpen(true)
        }}
      >
        <b className="font-semibold">{notice.title}</b>
        {notice.detail ? <span className="text-muted-foreground"> {notice.detail}</span> : null}
      </button>
      {open && anchor ? (
        <div
          ref={popover}
          role="group"
          aria-label={notice.title}
          className="fixed z-50 w-96 overflow-auto rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-xl"
          style={{ left: anchor.left, bottom: anchor.bottom, maxHeight: anchor.maxHeight }}
        >
          <FullText notice={notice} />
        </div>
      ) : null}
    </>
  )
}
