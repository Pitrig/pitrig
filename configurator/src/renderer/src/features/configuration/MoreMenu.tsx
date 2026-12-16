import { ChevronDown } from 'lucide-react'
import { useEffect } from 'react'

import { useFocusPopover } from '@/components/ui/use-focus-popover'
import { t } from '@shared/ui-text'

export interface MoreEntry {
  label: string
  run: () => void
  hint?: string
  reason?: string
  disabled?: boolean
  separatorBefore?: boolean
}

const WIDTH = 256

export function MoreMenu({ entries }: { entries: readonly MoreEntry[] }): React.JSX.Element {
  const { open, setOpen, trigger, popover, anchor } = useFocusPopover(WIDTH, 240)

  const placed = anchor !== undefined
  useEffect(() => {
    if (open && placed) popover.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus()
  }, [open, placed, popover])

  const move = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = [...(popover.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const step = event.key === 'ArrowDown' ? 1 : -1
    items[(at + step + items.length) % items.length]?.focus()
  }

  const choose = (entry: MoreEntry): void => {
    trigger.current?.focus()
    setOpen(false)
    entry.run()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="inline-flex h-8 flex-none items-center justify-center gap-1 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted @max-[60rem]/toolbar:px-2"
        title={t('notices.moreMenu.label')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return
          event.preventDefault()
          setOpen(true)
        }}
      >
        <span className="@max-[60rem]/toolbar:sr-only">{t('notices.moreMenu.label')}</span>
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </button>
      {open && anchor ? (
        <div
          ref={popover}
          role="menu"
          className="fixed z-50 overflow-auto rounded-md border bg-popover p-1 text-xs text-popover-foreground shadow-xl"
          style={{
            left: anchor.left,
            top: anchor.top,
            bottom: anchor.bottom,
            maxHeight: anchor.maxHeight,
            width: WIDTH
          }}
          onKeyDown={move}
        >
          {entries.map((entry) => (
            <div key={entry.label}>
              {entry.separatorBefore ? <div className="my-1 h-px bg-border" /> : null}
              <button
                type="button"
                role="menuitem"
                disabled={entry.disabled}
                title={entry.reason}
                className="flex min-h-7 w-full flex-col justify-center rounded px-2 py-1 text-left hover:bg-muted focus-visible:bg-muted disabled:opacity-50 disabled:hover:bg-transparent"
                onClick={() => choose(entry)}
              >
                <span className="flex items-center justify-between gap-4">
                  <span>{entry.label}</span>
                  {entry.hint ? <span className="text-muted-foreground">{entry.hint}</span> : null}
                </span>
                {entry.disabled && entry.reason ? (
                  <span className="text-[11px] text-muted-foreground">{entry.reason}</span>
                ) : null}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </>
  )
}
