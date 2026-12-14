import { CircleArrowDown, X } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { Button } from '@/components/ui/button'
import { useFocusPopover } from '@/components/ui/use-focus-popover'
import { useWorkspaceStore } from '@/app/workspace/workspace-store'
import { useHeldSession } from '@/features/device/use-held-session'
import { updateItems, type UpdateItem } from './update-items'
import { useUpdateStore } from './update-store'
import { t } from '@shared/ui-text'

const WIDTH = 440

export function UpdatesButton(): React.JSX.Element | null {
  const status = useUpdateStore((state) => state.status)
  const dismissed = useUpdateStore((state) => state.dismissed)
  const feedback = useUpdateStore((state) => state.feedback)
  const session = useHeldSession()
  const onFirmwarePage = useWorkspaceStore((state) => state.tab === 'firmware')
  const { open, setOpen, trigger, popover, anchor } = useFocusPopover(WIDTH)
  const placed = anchor !== undefined
  const openedByClick = useRef(false)
  useEffect(() => {
    if (!open || !placed || !openedByClick.current) return
    openedByClick.current = false
    popover.current?.querySelector<HTMLElement>('button')?.focus()
  }, [open, placed, popover])
  useEffect(() => {
    if (feedback) setOpen(true)
  }, [feedback, setOpen])
  const items = status
    ? updateItems(status, session).filter(
        (item) => !dismissed.includes(item.key) && !(onFirmwarePage && item.key.startsWith('firmware-'))
      )
    : []
  const empty = items.length === 0 && !feedback
  useEffect(() => {
    if (empty) setOpen(false)
  }, [empty, setOpen])
  if (empty) return null

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex h-7 flex-none items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-100 hover:bg-emerald-500/20"
        onClick={() => {
          openedByClick.current = !open
          setOpen(!open)
        }}
      >
        <CircleArrowDown aria-hidden="true" className="size-4 flex-none" />
        {items.length > 0 ? t('updates.button.count', { count: items.length }) : t('updates.button.label')}
      </button>
      {open && anchor ? (
        <div
          ref={popover}
          role="dialog"
          aria-label={t('updates.button.label')}
          className="fixed z-50 overflow-auto rounded-md border border-emerald-500/40 bg-popover shadow-xl"
          style={{ left: anchor.left, top: anchor.top, bottom: anchor.bottom, maxHeight: anchor.maxHeight, width: WIDTH }}
        >
          <UpdateList items={items} feedback={feedback} />
        </div>
      ) : null}
    </>
  )
}

function UpdateList({
  items,
  feedback
}: {
  items: readonly UpdateItem[]
  feedback: { kind: 'success' | 'error'; message: string } | undefined
}): React.JSX.Element {
  return (
    <div role="status" className="space-y-1.5 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
      {items.map((item) => (
        <div key={item.key} className="flex items-center gap-3">
          <CircleArrowDown aria-hidden="true" className="size-4 flex-none" />
          <p className="min-w-0 flex-1">{item.message}</p>
          <Button className="h-7 flex-none" variant="outline" onClick={item.act}>
            {item.label}
          </Button>
          <button
            type="button"
            aria-label={t('updates.banner.later')}
            title={t('updates.banner.later')}
            className="flex-none rounded p-1 text-emerald-200/80 hover:bg-emerald-500/20"
            onClick={() => useUpdateStore.getState().dismiss(item.key)}
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      ))}
      {feedback ? (
        <div className="flex items-center gap-3">
          <p className={`min-w-0 flex-1 ${feedback.kind === 'error' ? 'text-red-300' : ''}`}>
            {feedback.message}
          </p>
          <button
            type="button"
            aria-label={t('updates.banner.later')}
            className="flex-none rounded p-1 text-emerald-200/80 hover:bg-emerald-500/20"
            onClick={() => useUpdateStore.setState({ feedback: undefined })}
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
