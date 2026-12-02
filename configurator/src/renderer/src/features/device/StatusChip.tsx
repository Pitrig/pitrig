import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { usePopoverAnchor } from '@/components/ui/popover-anchor'

const POPOVER_WIDTH_PX = 340

const TONES = {
  red: 'border-red-500/40 bg-red-500/15 text-red-300',
  amber: 'border-amber-500/40 bg-amber-500/15 text-amber-300'
}

export function StatusChip({
  tone,
  label,
  title,
  role,
  children
}: {
  tone: keyof typeof TONES
  label: string
  title: string
  role: 'alert' | 'status'
  children: (close: () => void) => React.ReactNode
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const dismiss = useCallback(() => setOpen(false), [])
  const { trigger, popover, anchor } = usePopoverAnchor(open, POPOVER_WIDTH_PX, dismiss)
  useEffect(() => {
    if (!open) return undefined
    const button = trigger.current
    return () => {
      const active = document.activeElement
      if (!active || active === document.body) button?.focus()
    }
  }, [open, trigger])
  return (
    <>
      <button
        ref={trigger}
        type="button"
        role={role}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={title}
        className={`inline-flex h-6 min-w-0 max-w-full items-center rounded-md border px-2 text-xs font-medium ${TONES[tone]}`}
        onClick={() => setOpen(!open)}
      >
        <span className="truncate">{label}</span>
      </button>
      {open && anchor
        ? createPortal(
            <div
              ref={popover}
              role="dialog"
              aria-label={label}
              className="fixed z-50 flex flex-col gap-2 overflow-y-auto rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-md"
              style={{
                left: anchor.left,
                top: anchor.top,
                bottom: anchor.bottom,
                width: POPOVER_WIDTH_PX,
                maxHeight: anchor.maxHeight
              }}
            >
              {children(dismiss)}
            </div>,
            document.body
          )
        : null}
    </>
  )
}
